---
title: Lanzamiento oscuro
slug: lanzamiento-oscuro
category: devops
kind: pattern
summary: Ejecuta un comportamiento nuevo del back end en producción sobre peticiones reales de las personas usuarias sin mostrarle sus resultados a nadie, para poder medir su carga, su rendimiento y su corrección antes del lanzamiento público.
aliases:
  - Lanzamiento en la oscuridad
  - Entrega oscura
  - Dark Launch
  - Dark Launching
  - Dark Release
tags:
  - deployment
  - release-engineering
  - capacity-planning
  - risk-reduction
related:
  - interruptor-de-funcionalidades
  - réplica-de-tráfico
  - lanzamiento-canario
  - despliegue-azul-verde
  - rama-por-abstracción
  - entrega-continua
  - métricas-de-aplicación
  - desarrollo-basado-en-el-tronco
---
# Lanzamiento oscuro

## Resumen

Un lanzamiento oscuro entrega una funcionalidad nueva a producción y la invoca desde el tráfico real de las personas usuarias, pero esconde su salida: las personas usuarias reciben exactamente la experiencia que tenían antes, mientras el nuevo camino de código se ejecuta entre bastidores. Aprendes cómo se comporta la funcionalidad bajo carga real, con datos reales, mucho antes de que alguien pueda verla. Cuando los números son buenos, enciendes la parte visible.

## También conocido como

Lanzamiento en la oscuridad (Dark Launching), entrega oscura (Dark Release). Algunos equipos dicen «lanzar en modo sombra», lo que se solapa con la [Réplica de tráfico](../réplica-de-tráfico/); la distinción se explica abajo.

## Intención

Separar el riesgo operativo de una funcionalidad nueva (carga, latencia, fallos, corrección de los datos) del riesgo de producto de exponerla, y retirar primero el riesgo operativo, con tráfico de producción, mientras las personas usuarias no se ven afectadas.

## Problema

Una tienda en línea planifica añadir recomendaciones de «los clientes también compraron» a la página de checkout. El motor de recomendaciones es un servicio nuevo que consulta un modelo grande y un grafo de productos. En las pruebas de carga gestionó 2000 peticiones por segundo con holgura. Pero nadie conoce la forma real del tráfico del checkout: las ráfagas durante las promociones, la cola larga de carritos con 80 artículos, la parte de los carritos que vienen de cuentas mayoristas con catálogos poco comunes. Si resulta que el motor añade 400 milisegundos al checkout, o se cae en el pico del Black Friday, la tienda se entera en el peor momento, frente a los clientes, con marketing habiendo ya anunciado la funcionalidad.

El equipo podría ejecutar más [pruebas de carga](https://en.wikipedia.org/wiki/Load_testing) sintéticas, pero el tráfico sintético siempre se pierde de algo. Podría lanzarla a una parte pequeña de las personas usuarias, pero entonces esas personas verían una funcionalidad probada a medias. Lo que quiere es el tráfico real sin la exposición real.

## Contexto y fuerzas

- **El tráfico real es la mejor prueba de carga.** Su mezcla, sus ráfagas y sus datos no se pueden sintetizar fielmente.
- **La exposición crea compromisos.** Una vez que las personas usuarias ven una funcionalidad, quitarla es una decisión de producto, no técnica.
- **El camino nuevo cuesta recursos.** Llamarlo en segundo plano consume capacidad en quien llama y en el servicio nuevo, y ese coste es exactamente lo que quieres medir.
- **El camino de la persona usuaria no debe hacerse más lento.** La llamada oscura no debe añadir latencia ni fallos a la petición que la disparó.
- **Los efectos secundarios son peligrosos.** Si el código nuevo escribe datos, envía correos o cobra tarjetas, ejecutarlo de forma invisible puede causar un daño muy visible.
- **Los tiempos de marketing y de ingeniería difieren.** El código está listo mucho antes de la fecha de lanzamiento; el anuncio público es un evento aparte.

## Solución

Despliega el código nuevo a producción y llámalo desde el camino de petición existente, pero descarta su resultado o regístralo en silencio en lugar de mostrarlo. Controla la llamada con un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/), para poder subir la fracción de peticiones que disparan el camino oscuro de $1 a $2 %, y apagarla al instante si causa problemas. Mide todo sobre el camino oscuro: latencia, tasa de error, uso de recursos tanto en quien llama como en quien recibe y, donde sea posible, si sus resultados son correctos. Cuando los números te satisfagan, añade la parte de cara a las personas usuarias. La descripción de Martin Fowler sugiere construir esa parte visible al final, detrás de una Keystone Interface (interfaz clave): una última pieza de interfaz que, una vez añadida, hace visible la funcionalidad que ya está en ejecución.

Los participantes son:

- **Camino de petición existente**: atiende a la persona usuaria como antes y sigue siendo la fuente de verdad de la respuesta.
- **Camino oscuro**: la funcionalidad nueva, invocada con entradas reales.
- **Interruptor**: decide, por petición, si invocar el camino oscuro, y con qué tasa de muestreo.
- **Envoltorio de aislamiento**: ejecuta la llamada oscura de forma asíncrona o con un límite de tiempo estricto, captura todos sus errores y suprime sus efectos secundarios.
- **Telemetría**: registra el comportamiento del camino oscuro y, de forma opcional, compara sus resultados con los del camino existente.

En qué se distingue de sus vecinos:

- Un **[Interruptor de funcionalidades](../interruptor-de-funcionalidades/)** es un mecanismo; un lanzamiento oscuro es uno de sus usos, en el que el interruptor controla la invocación y no la visibilidad.
- La **[Réplica de tráfico](../réplica-de-tráfico/)** copia las peticiones en la capa de red hacia un despliegue aparte y descarta sus respuestas. Un lanzamiento oscuro ocurre dentro de la aplicación, que elige qué llamar y con qué datos, y por lo general apunta a una capacidad nueva y no a una versión nueva de una existente.
- Un **[Lanzamiento canario](../lanzamiento-canario/)** expone los resultados de la versión nueva a una rebanada de las personas usuarias. En un lanzamiento oscuro, ninguna persona usuaria ve los resultados con ninguna parte del tráfico.
- El **[Despliegue azul-verde](../despliegue-azul-verde/)** trata de qué build atiende el tráfico. Un lanzamiento oscuro se ejecuta dentro del build que esté en vivo.

## Estructura

```mermaid
sequenceDiagram
    participant U as User
    participant C as Checkout service
    participant T as Toggle
    participant R as Recommendation service (dark)
    participant M as Metrics
    U->>C: POST /checkout
    C->>T: dark-launch "recommendations"?
    T-->>C: yes (sampled 10%)
    C-)R: getRecommendations(cart) in background
    C-->>U: checkout page (unchanged)
    R--)C: results or error
    C->>M: latency, errors, result size
```

El servicio de checkout atiende a la persona usuaria exactamente como antes. Cuando el interruptor muestrea la petición, el servicio dispara la llamada oscura sin esperarla, devuelve la respuesta normal y registra lo que pasó con la llamada oscura cuando termina. El servicio de recomendaciones ve tráfico real; la persona usuaria no ve nada nuevo.

## Ejemplo

La función auxiliar de abajo ejecuta una llamada oscura en segundo plano, con una tasa de muestreo, un timeout estricto y un aislamiento total de errores. Registra la latencia y el resultado, y de forma opcional puede comparar el resultado oscuro con un valor del camino en vivo.

```typescript
interface DarkLaunchToggles {
  sampleRate(feature: string): number; // 0..1, read from the toggle system on each call
}

interface DarkMetrics {
  timing(name: string, ms: number, tags: Record<string, string>): void;
  increment(name: string, tags: Record<string, string>): void;
}

interface DarkCallOptions<T> {
  feature: string;
  timeoutMs: number;
  call: (signal: AbortSignal) => Promise<T>;
  inspect?: (result: T) => Record<string, string>; // extra tags, never the raw result
}

export class DarkLauncher {
  constructor(
    private readonly toggles: DarkLaunchToggles,
    private readonly metrics: DarkMetrics,
    private readonly random: () => number = Math.random,
  ) {}

  /** Fire and forget. Never throws, never delays the caller. */
  run<T>(options: DarkCallOptions<T>): void {
    if (this.random() >= this.toggles.sampleRate(options.feature)) return;

    const started = performance.now();
    const signal = AbortSignal.timeout(options.timeoutMs);
    const tags = { feature: options.feature };

    void options
      .call(signal)
      .then((result) => {
        const extra = options.inspect?.(result) ?? {};
        this.metrics.increment("dark_launch.calls", { ...tags, ...extra, outcome: "ok" });
      })
      .catch((error: unknown) => {
        const outcome = signal.aborted ? "timeout" : "error";
        this.metrics.increment("dark_launch.calls", { ...tags, outcome });
        if (outcome === "error") console.warn(`dark launch ${options.feature} failed`, error);
      })
      .finally(() => {
        this.metrics.timing("dark_launch.latency_ms", performance.now() - started, tags);
      });
  }
}
```

Aquí está en el flujo del checkout. El cliente de recomendaciones es el código nuevo; la respuesta del checkout no depende de él de ninguna forma.

```typescript
interface Cart { id: string; customerId: string; lines: Array<{ sku: string; quantity: number }> }
interface Recommendation { sku: string; score: number }

interface RecommendationClient {
  forCart(cart: Cart, options: { signal: AbortSignal; dryRun: true }): Promise<Recommendation[]>;
}

declare const toggles: DarkLaunchToggles;
declare const metrics: DarkMetrics;
declare const recommendations: RecommendationClient;
declare function priceCart(cart: Cart): Promise<{ totalCents: number }>;
declare function renderCheckout(cart: Cart, totals: { totalCents: number }): string;

const dark = new DarkLauncher(toggles, metrics);

export async function checkoutPage(cart: Cart): Promise<string> {
  dark.run({
    feature: "checkout-recommendations",
    timeoutMs: 800,
    call: (signal) => recommendations.forCart(cart, { signal, dryRun: true }),
    inspect: (recs) => ({ empty: String(recs.length === 0) }),
  });

  const totals = await priceCart(cart);
  return renderCheckout(cart, totals); // unchanged: no recommendations shown yet
}
```

Tres detalles importan. El indicador `dryRun: true` le dice al servicio de recomendaciones que no escriba logs de impresiones ni actualice modelos a partir de este tráfico, porque ninguna persona usuaria vio nada. El timeout pone un tope a cuánto tiempo puede el trabajo en segundo plano retener recursos en el proceso del checkout. Y la llamada oscura empieza antes del trabajo de precios para que se ejecute en paralelo con la petición real, que es lo que harás cuando la funcionalidad salga en vivo; medirla en esa posición te dice el coste verdadero.

Cuando sales en vivo, reemplazas la llamada de disparar y olvidar por una llamada que se espera (con su propio [Tiempo de espera](../tiempo-de-espera/) y una alternativa) y añades el panel de recomendaciones a la página. Ese último cambio es la pieza clave.

## Cuándo usarlo

- Una funcionalidad nueva añade una carga o una latencia importantes a un camino de petición existente, y necesitas saber cuánto antes de que las personas usuarias dependan de ella.
- Un servicio de back end nuevo debe demostrarse a escala de producción antes de una fecha de lanzamiento público.
- Estás reemplazando un algoritmo y quieres comparar los resultados nuevos con los antiguos sobre entradas reales antes de cambiar.
- Los patrones de tráfico reales (ráfagas, sesgo en los datos, colas largas) son difíciles de reproducir en un entorno de pruebas.
- Producto e ingeniería quieren desacoplar «el código está en producción» de «la funcionalidad está anunciada».

## Cuándo no usarlo

- Cuando el camino nuevo tiene efectos secundarios que no puedes suprimir, como cobrar tarjetas, enviar mensajes o escribir en sistemas de registro sin un modo de prueba en seco.
- Cuando quien llama no puede pagar la carga extra. Un lanzamiento oscuro gasta capacidad real; en un servicio saturado puede causar la caída que pretendía evitar.
- Cuando necesitas aprender cómo reaccionan las personas usuarias. Nadie ve una funcionalidad oscura, así que para eso usa [Pruebas A/B](../pruebas-a-b/) o un [Lanzamiento canario](../lanzamiento-canario/).
- Cuando quieres probar toda una versión nueva de un servicio existente contra entradas idénticas sin tocar el código de la aplicación. La [Réplica de tráfico](../réplica-de-tráfico/) hace eso en la capa de infraestructura.
- Cuando los datos involucrados todavía no se pueden enviar legalmente al componente nuevo, por ejemplo un proveedor nuevo que no ha pasado la revisión de privacidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Valida la carga, la latencia y los errores con tráfico real y datos reales | Consume capacidad de producción en trabajo cuyos resultados se desechan |
| Las personas usuarias no ven nada, así que un fallo es invisible para ellas | Los efectos secundarios deben desactivarse con cuidado o se filtran al mundo real |
| Subida gradual e interruptor de apagado mediante un interruptor | Añade código e interruptores temporales que hay que quitar después |
| Desacopla el despliegue del lanzamiento público | Mide solo el comportamiento del sistema, no el de las personas usuarias |
| Permite comparar los resultados entre la lógica antigua y la nueva | El trabajo en segundo plano todavía puede agotar recursos compartidos como los pools de conexiones |

La tensión central está entre el realismo y la seguridad. Cuanto más fielmente refleje el camino oscuro lo que hará la funcionalidad en vivo, más aprendes, y más oportunidades tiene de afectar a personas usuarias reales a través de los recursos compartidos o los efectos secundarios. Lleva el realismo al máximo en las lecturas y en la carga, y niégalo en las escrituras: ejecuta las consultas reales con el volumen real, pero haz de cada efecto visible desde fuera una operación nula hasta el lanzamiento.

## Notas de implementación

- **Aísla los recursos.** Dale al cliente oscuro su propio pool de conexiones o su propio límite de concurrencia (consulta [Mamparo](../mamparo/)) para que un servicio nuevo lento no deje sin recursos al camino en vivo.
- **Muestrea y después sube.** Empieza en 1 %, vigila la latencia propia de quien llama además de la del camino oscuro, y aumenta por pasos. El interruptor es tu interruptor de apagado.
- **Compara los resultados cuando reemplazas lógica.** Para una implementación nueva de un comportamiento existente, ejecuta ambas, devuelve el resultado antiguo y registra las discrepancias. La biblioteca de código abierto Scientist de GitHub está construida justo alrededor de esta idea.
- **Mantén los resultados oscuros fuera de la analítica.** Etiqueta el tráfico oscuro para que los paneles, la facturación y los datos de entrenamiento de aprendizaje automático no lo cuenten como real.
- **Planifica la limpieza.** Después del lanzamiento, borra el envoltorio oscuro y el interruptor. Los interruptores de lanzamiento oscuro son interruptores de lanzamiento de vida corta en la clasificación de Pete Hodgson, y los que se quedan se convierten en código muerto.
- **Vigila a quien llama.** El riesgo principal de un lanzamiento oscuro no es que falle el servicio nuevo; es que el servicio antiguo se haga más lento por el trabajo extra.

## Usos conocidos

- Ingenieros de Facebook describieron en 2008 el lanzamiento oscuro de Facebook Chat: el back end del chat recibió tráfico real desde las páginas de las personas usuarias existentes antes de que la interfaz del chat fuera visible.
- La biblioteca Scientist de GitHub (en Ruby, con versiones para otros lenguajes) ejecuta en producción un camino de código candidato junto al existente e informa de las discrepancias, un lanzamiento oscuro para las refactorizaciones.
- Los productos de gestión de funcionalidades como LaunchDarkly y Unleash, y los estándares abiertos como OpenFeature, ofrecen los interruptores con muestreo de los que dependen los lanzamientos oscuros.

## Patrones relacionados

- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): el mecanismo que controla si el camino oscuro se ejecuta y con qué tasa.
- [Réplica de tráfico](../réplica-de-tráfico/): la contraparte a nivel de infraestructura, que copia peticiones completas hacia un despliegue aparte.
- [Lanzamiento canario](../lanzamiento-canario/): el siguiente paso después de un lanzamiento oscuro, cuando algunas personas usuarias ven los resultados.
- [Rama por abstracción](../rama-por-abstracción/): introduce la costura donde las implementaciones antigua y nueva pueden ejecutarse lado a lado.
- [Mamparo](../mamparo/): evita que el uso de recursos del camino oscuro dañe al camino en vivo.
- [Métricas de aplicación](../métricas-de-aplicación/): lo que de verdad aprendes de un lanzamiento oscuro.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): el lanzamiento oscuro permite que las funcionalidades sin terminar se fusionen y desplieguen de forma continua.
- [Entrega continua](../entrega-continua/): la práctica más amplia que separa el despliegue del lanzamiento.

## Referencias y lecturas adicionales

- Martin Fowler, «DarkLaunching», martinfowler.com, 2020. <https://martinfowler.com/bliki/DarkLaunching.html>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Eugene Letuchy, «Facebook Chat», nota de Facebook Engineering, 2008.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Gene Kim, Jez Humble, Patrick Debois, John Willis y Nicole Forsgren, *The DevOps Handbook*, 2.ª edición, IT Revolution, 2021. Habla de los lanzamientos oscuros como una técnica de lanzamiento de bajo riesgo. <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- GitHub, Scientist: «A Ruby library for carefully refactoring critical paths». <https://github.com/github/scientist>
- Wikipedia, «Feature toggle». <https://en.wikipedia.org/wiki/Feature_toggle>
