---
title: Despliegue azul-verde
slug: despliegue-azul-verde
category: devops
kind: pattern
summary: Opera dos entornos de producción idénticos, despliega la versión nueva en el que está inactivo y cambia todo el tráfico hacia él de una sola vez, manteniendo el antiguo listo para una reversión instantánea.
aliases:
  - Lanzamiento azul/verde
  - Despliegue rojo-negro
  - Blue-Green Deployment
  - Blue/Green Release
  - Red-Black Deployment
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - rollback
related:
  - lanzamiento-canario
  - despliegue-gradual
  - interruptor-de-funcionalidades
  - entrega-continua
  - infraestructura-inmutable
  - monitorización-de-extremos-de-salud
  - lanzamiento-oscuro
  - pipeline-de-despliegue
---
# Despliegue azul-verde

## Resumen

El despliegue azul-verde mantiene dos entornos de producción tan idénticos como puedas hacerlos. Uno (digamos el azul) atiende todo el tráfico en vivo mientras el otro (el verde) recibe la nueva versión, se prueba en su lugar y después toma todo el tráfico con un solo cambio en el enrutador. Si algo sale mal, vuelves al anterior, y la versión antigua sigue ahí, caliente e intacta.

## También conocido como

Lanzamiento azul/verde (Blue/Green Release). Netflix popularizó el nombre «rojo/negro» (red/black) para la misma idea en sus herramientas de Spinnaker; algunos equipos también dicen «entornos A/B», que es fácil de confundir con las [Pruebas A/B](../pruebas-a-b/) y conviene evitar.

## Intención

Hacer que el momento del lanzamiento sea un cambio de enrutamiento barato, rápido y reversible en lugar de una actualización lenta en el lugar, para obtener un [tiempo fuera de servicio](https://en.wikipedia.org/wiki/Downtime) cercano a cero y una reversión que tarda segundos en lugar de un nuevo despliegue.

## Problema

Imagina un supermercado en línea que despliega los martes por la noche. El script de despliegue detiene el servicio de pedidos en cada servidor, copia los archivos nuevos, ejecuta una [migración de esquema](https://en.wikipedia.org/wiki/Schema_migration) y vuelve a arrancar el servicio. Durante diez minutos los clientes ven errores. Después, un martes, el build nuevo tiene un bug en el total del checkout que solo aparece con carritos reales. El equipo decide revertir, lo que significa ejecutar el mismo procedimiento lento al revés: detener, copiar los archivos antiguos, arrancar. La reversión tarda otros quince minutos, durante los cuales la mitad de los servidores ejecuta una versión y la otra mitad otra, y nadie está muy seguro de cuál.

Aquí duelen dos cosas. El lanzamiento mismo causa una caída, y el lanzamiento no se puede deshacer rápido. Ambas vienen de la misma raíz: la versión nueva se instala encima de la antigua, en el lugar donde se está atendiendo a los clientes. Nunca hay un momento en que la versión nueva esté ejecutándose por completo y verificada antes de que los clientes dependan de ella, y nunca hay un momento después del cambio en que la versión antigua siga intacta.

## Contexto y fuerzas

- **Las personas usuarias esperan que el servicio siga arriba.** Las ventanas de mantenimiento a las 2:00 son cada vez menos aceptables para los productos globales.
- **La velocidad de la reversión importa más que su elegancia.** Cuando el checkout está roto, cada minuto cuesta dinero. «Vuelve a desplegar la versión anterior» es demasiado lento.
- **Producción es la única prueba real.** Staging nunca coincide del todo con la configuración, los datos ni la red de producción, así que quieres probar el build nuevo en el entorno real antes de que lleguen los clientes.
- **La infraestructura cuesta dinero.** Dos entornos de producción completos duplican más o menos la factura de cómputo durante un lanzamiento, o de forma permanente si mantienes ambos en ejecución.
- **El estado no se duplica fácilmente.** Los servidores de aplicación sin estado son fáciles de clonar. Las bases de datos, las cachés, las colas y las sesiones de las personas usuarias las comparten ambos entornos y deben funcionar con ambas versiones a la vez.
- **Las versiones mezcladas confunden.** Una actualización en el lugar deja un periodo en el que algunos servidores ejecutan el código antiguo y otros el nuevo; muchos equipos prefieren un solo cambio atómico.

## Solución

Aprovisiona dos entornos completos para la parte sin estado del sistema: los servidores de aplicación, los trabajadores y su configuración. Pon un enrutador delante de ellos: un [balanceador de carga](https://en.wikipedia.org/wiki/Load_balancing_(computing)), un [proxy inverso](https://en.wikipedia.org/wiki/Reverse_proxy), un registro DNS o una ruta de service mesh. En cualquier momento exactamente un entorno está en vivo.

Un lanzamiento va así:

1. Despliega la versión nueva en el entorno inactivo (el verde). Ningún tráfico de clientes llega a él.
2. Caliéntalo y verifícalo: verificaciones de salud, pruebas de humo, quizá personas usuarias internas dirigidas a él mediante un encabezado.
3. Cambia el enrutador para que todo el tráfico nuevo vaya al verde. El azul deja de recibir peticiones nuevas y termina las que están en curso.
4. Vigila las métricas. Si algo está mal, devuelve el enrutador al azul.
5. Una vez que tengas confianza, el azul pasa a ser el entorno inactivo y el destino del siguiente lanzamiento.

Los participantes son:

- **Dos entornos**: pilas intercambiables, construidas a partir de las mismas imágenes y la misma configuración, que difieren solo en la versión.
- **Enrutador**: el único interruptor que decide qué entorno está en vivo.
- **Controlador del cambio**: la automatización (por lo general una etapa del [Pipeline de despliegue](../pipeline-de-despliegue/)) que verifica el entorno inactivo y cambia el enrutador.
- **Estado compartido**: las bases de datos y otros almacenes que usan ambos entornos, que se mantienen compatibles con ambas versiones.

La diferencia clave con un [Despliegue gradual](../despliegue-gradual/) es que la versión nueva está completa y verificada antes de que cualquier cliente la vea, y el cambio es de una sola vez. La diferencia clave con un [Lanzamiento canario](../lanzamiento-canario/) es que el azul-verde mueve el 100 % del tráfico en un solo paso; un canario mueve primero una rebanada pequeña y observa. Muchos equipos los combinan: despliegan al verde, envían ahí el 5 % y después cambian el resto.

## Estructura

```mermaid
flowchart LR
    Users[Users] --> Router{Router}
    Router -- live --> Blue[Blue environment v1]
    Router -. idle .-> Green[Green environment v2]
    Pipeline[Cutover controller] -- deploy and verify --> Green
    Pipeline -- flip --> Router
    Blue --> DB[(Shared database)]
    Green --> DB
```

Las personas usuarias siempre hablan con el enrutador. El controlador del cambio despliega la v2 en el verde mientras el azul atiende el tráfico, verifica el verde directamente (saltándose el enrutador o usando una ruta privada) y después cambia el enrutador. Ambos entornos leen y escriben en la misma base de datos, y por eso los cambios de esquema deben ser compatibles con ambas versiones. Después del cambio, el azul queda inactivo y pasa a ser el destino de la reversión y, más adelante, del siguiente lanzamiento.

## Ejemplo

El lado de la aplicación necesita dos cosas: un endpoint de disponibilidad que informe su versión y rechace el tráfico hasta estar caliente, y un apagado ordenado para que las peticiones en curso terminen cuando el enrutador se mueve a otro sitio. El controlador del cambio es un pequeño programa en TypeScript que ejecuta un pipeline.

```typescript
import { createServer } from "node:http";

const version = process.env.APP_VERSION ?? "unknown";
const color = process.env.ENV_COLOR ?? "unknown"; // "blue" or "green"
let ready = false;
let draining = false;

async function warmUp(): Promise<void> {
  await loadPriceCatalogIntoCache(); // avoid cold-cache latency right after cutover
  await openDatabasePool();
  ready = true;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz/ready") {
    const ok = ready && !draining;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ version, color, ready: ok }));
    return;
  }
  handleOrderRequest(req, res);
});

process.on("SIGTERM", () => {
  draining = true; // router health checks now fail, so no new requests arrive
  server.close(() => process.exit(0)); // in-flight requests finish first
  setTimeout(() => process.exit(1), 30_000).unref();
});

server.listen(8080, () => void warmUp());

declare function loadPriceCatalogIntoCache(): Promise<void>;
declare function openDatabasePool(): Promise<void>;
declare function handleOrderRequest(req: unknown, res: unknown): void;
```

El controlador verifica el entorno inactivo, cambia el enrutador, vigila la tasa de error durante unos minutos y vuelve automáticamente al anterior si sube.

```typescript
type Color = "blue" | "green";

interface Router {
  liveColor(): Promise<Color>;
  pointTo(color: Color): Promise<void>; // for example, swap a load balancer target group
}

interface Metrics {
  errorRate(color: Color, windowSeconds: number): Promise<number>; // 0..1
}

interface CutoverOptions {
  expectedVersion: string;
  baseUrl: Record<Color, string>; // private URLs that bypass the router
  smokeTests: Array<(baseUrl: string) => Promise<void>>;
  maxErrorRate: number;
  watchMinutes: number;
}

const other = (c: Color): Color => (c === "blue" ? "green" : "blue");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blueGreenCutover(router: Router, metrics: Metrics, opts: CutoverOptions): Promise<Color> {
  const live = await router.liveColor();
  const idle = other(live);
  const idleUrl = opts.baseUrl[idle];

  const health = await fetch(`${idleUrl}/healthz/ready`, { signal: AbortSignal.timeout(5_000) });
  const body = (await health.json()) as { version: string; ready: boolean };
  if (!health.ok || !body.ready || body.version !== opts.expectedVersion) {
    throw new Error(`${idle} is not ready with ${opts.expectedVersion} (reports ${body.version})`);
  }
  for (const test of opts.smokeTests) await test(idleUrl);

  await router.pointTo(idle);
  console.info(`cutover: ${live} -> ${idle} (${opts.expectedVersion})`);

  for (let minute = 0; minute < opts.watchMinutes; minute++) {
    await sleep(60_000);
    const rate = await metrics.errorRate(idle, 60);
    if (rate > opts.maxErrorRate) {
      await router.pointTo(live); // the old version is still running, so this is instant
      throw new Error(`rolled back to ${live}: error rate ${(rate * 100).toFixed(2)}%`);
    }
  }
  return idle;
}

// Usage in a pipeline step
const smokeTests = [
  async (url: string) => {
    const res = await fetch(`${url}/api/catalog/items?limit=1`);
    if (!res.ok) throw new Error(`catalog smoke test failed: ${res.status}`);
  },
  async (url: string) => {
    const res = await fetch(`${url}/api/carts/quote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-synthetic": "true" },
      body: JSON.stringify({ items: [{ sku: "APPLE-1KG", quantity: 2 }] }),
    });
    if (!res.ok) throw new Error(`quote smoke test failed: ${res.status}`);
  },
];

declare const loadBalancerRouter: Router;
declare const prometheusMetrics: Metrics;

await blueGreenCutover(loadBalancerRouter, prometheusMetrics, {
  expectedVersion: "2026.12.11-3",
  baseUrl: { blue: "http://orders-blue.internal", green: "http://orders-green.internal" },
  smokeTests,
  maxErrorRate: 0.01,
  watchMinutes: 10,
});
```

La infraestructura detrás de `Router` varía. En un balanceador de carga en la nube, por lo general es una regla del listener que intercambia los grupos de destino. En Kubernetes puede ser un Service cuyo selector de etiquetas cambia de `color: blue` a `color: green`. Con DNS es un cambio de registro, que es la opción más lenta porque los clientes y los resolvedores guardan en caché las respuestas durante el tiempo de vida del registro.

## Cuándo usarlo

- Necesitas lanzamientos con un tiempo fuera de servicio cercano a cero y una reversión que se mide en segundos.
- Tu capa de aplicación no tiene estado, o su estado vive en almacenes compartidos que pueden servir a dos versiones a la vez.
- Quieres ejecutar pruebas de humo contra el entorno real de producción antes de que lleguen los clientes.
- Prefieres un cambio de una sola vez a un periodo de versiones mezcladas, por ejemplo porque dos versiones no coinciden en un detalle del protocolo que no puedes hacer compatible.
- Puedes pagar (o alquilar de forma temporal) una segunda copia de la capa de aplicación.

## Cuándo no usarlo

- Cuando un cambio de esquema o de datos no se puede hacer compatible hacia atrás. Ambos entornos comparten la base de datos, así que la versión antigua debe seguir funcionando después de la migración, o la reversión es una ficción.
- Cuando el sistema tiene sobre todo estado: un estado grande en memoria, conexiones persistentes de larga vida o discos locales que no se pueden clonar rápido.
- Cuando duplicar la capacidad es impagable y no hay capacidad elástica que pedir prestada. Un [Despliegue gradual](../despliegue-gradual/) actualiza en el lugar con poca capacidad de sobra.
- Cuando necesitas limitar el radio de impacto de un mal lanzamiento a una parte pequeña de las personas usuarias. El azul-verde expone a todos a la vez; usa un [Lanzamiento canario](../lanzamiento-canario/).
- Cuando el riesgo está en una funcionalidad, no en el binario. Encender y apagar una funcionalidad es trabajo de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/), sin ningún cambio de entorno.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cambio con un tiempo fuera de servicio cercano a cero | Hasta el doble de infraestructura durante los lanzamientos |
| La reversión es un cambio en el enrutador, no un nuevo despliegue | La base de datos y el resto del estado compartido deben admitir ambas versiones |
| La versión nueva se verifica en producción antes de que lleguen las personas usuarias | Todas las personas usuarias se topan a la vez con un mal lanzamiento si la verificación no lo detecta |
| Sin un periodo de versiones mezcladas atendiendo a las personas usuarias | Las conexiones y las sesiones de larga vida deben drenarse o migrarse |
| Modelo mental simple: un interruptor, dos estados | El entorno inactivo puede desviarse del que está en vivo si no se reconstruye cada vez |

La tensión central está entre la velocidad de la reversión y el alcance de la exposición. El azul-verde te da la forma más rápida posible de deshacer, pero el cambio expone a todas las personas usuarias a la versión nueva al mismo tiempo, así que un defecto que las pruebas de humo no detectan afecta a todos hasta que alguien lo nota. La respuesta suele ser acortar el tiempo para notarlo: vigilancia automatizada de las métricas después del cambio, como en el ejemplo, y en los sistemas de más riesgo una breve fase canaria en el verde antes del cambio completo.

## Notas de implementación

- **Trata la base de datos por separado.** Usa el enfoque de expandir y contraer que Danilo Sato llama [cambio paralelo](https://martinfowler.com/bliki/ParallelChange.html): añade primero las columnas y tablas nuevas, despliega código que funcione con ambas formas, haz el cambio y quita las estructuras antiguas solo en un lanzamiento posterior, cuando ya no se necesite la reversión.
- **Drena las conexiones.** Después del cambio, el entorno antiguo debe fallar su verificación de disponibilidad, dejar de aceptar conexiones nuevas y terminar el trabajo en curso. Los WebSockets y los long polls necesitan una estrategia explícita de reconexión.
- **No dejes que el entorno inactivo se pudra.** Reconstrúyelo a partir de las mismas imágenes en cada lanzamiento (consulta [Infraestructura inmutable](../infraestructura-inmutable/)). Un entorno que pasó un mes inactivo con ajustes manuales no es un destino de reversión seguro.
- **Guarda las sesiones fuera de los entornos.** Guarda las sesiones en un almacén compartido o en tokens firmados; si no, el cambio cierra la sesión de todos.
- **Cuidado con los trabajadores en segundo plano.** Los consumidores de colas de ambos entornos van a procesar felices la misma cola. Detén los trabajadores del entorno inactivo hasta el cambio, o asegúrate de que ambas versiones gestionen los mensajes de la misma forma.
- **Evita el DNS para el cambio cuando puedas.** Los clientes que ignoran el tiempo de vida siguen llegando al entorno antiguo durante minutos u horas.
- **Prueba el camino de reversión.** Cambia de ida y vuelta en un ensayo en staging; una reversión que nunca se ha ejercitado falla justo cuando la necesitas.

## Usos conocidos

- AWS publica un whitepaper sobre los despliegues azul/verde, y AWS CodeDeploy y Elastic Beanstalk admiten tipos de despliegue azul/verde.
- Los slots de despliegue de Azure App Service te permiten desplegar a un slot de staging e intercambiarlo con producción.
- La estrategia de despliegue «rojo/negro» de Spinnaker implementa el patrón para los grupos de servidores en la nube.
- Argo Rollouts ofrece una estrategia azul-verde para Kubernetes con Services de vista previa y activos.
- La documentación de Cloud Foundry describe el despliegue azul-verde usando el mapeo de rutas entre dos aplicaciones.

## Patrones relacionados

- [Lanzamiento canario](../lanzamiento-canario/): mueve primero una parte pequeña del tráfico en lugar de todo de una vez; a menudo se combina con el azul-verde.
- [Despliegue gradual](../despliegue-gradual/): reemplaza las instancias en el lugar, lote por lote, con menos capacidad de sobra y una reversión más lenta.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): separa el lanzamiento de una funcionalidad del despliegue del código; el azul-verde separa el despliegue del código de su exposición.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejercita caminos de código nuevos en producción sin que las personas usuarias vean los resultados.
- [Infraestructura inmutable](../infraestructura-inmutable/): hace de cada entorno un build nuevo y reproducible, lo que mantiene de verdad idénticos al azul y al verde.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): da la señal de disponibilidad de la que depende el cambio.
- [Entrega continua](../entrega-continua/): la práctica en la que el azul-verde se describió como una técnica central de lanzamiento.
- [Pipeline de despliegue](../pipeline-de-despliegue/): aloja la automatización del cambio y de la reversión.

## Referencias y lecturas adicionales

- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Su discusión sobre desplegar y lanzar aplicaciones le presentó el patrón a un público amplio. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, «BlueGreenDeployment», martinfowler.com, 2010. <https://martinfowler.com/bliki/BlueGreenDeployment.html>
- Danilo Sato, «ParallelChange», martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Amazon Web Services, «Blue/Green Deployments on AWS», whitepaper de AWS. <https://docs.aws.amazon.com/whitepapers/latest/blue-green-deployments/welcome.html>
- Microsoft, «Set up staging environments in Azure App Service». <https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots>
- Documentación de Argo Rollouts. <https://argo-rollouts.readthedocs.io/en/stable/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Habla del despliegue sin tiempo fuera de servicio y de la compatibilidad de esquemas. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, «Blue–green deployment». <https://en.wikipedia.org/wiki/Blue-green_deployment>
