---
title: Monitorización sintética
slug: monitorización-sintética
category: devops
kind: pattern
summary: Ejecuta transacciones con script contra tu sistema de producción de forma programada, desde fuera, para enterarte de que un recorrido de las personas usuarias está roto antes de que ellas te lo digan.
aliases:
  - Monitorización de transacciones sintéticas
  - Monitorización activa
  - Monitorización proactiva
  - Synthetic Monitoring
  - Synthetic Transaction Monitoring
  - Active Monitoring
  - Proactive Monitoring
tags:
  - observability
  - monitoring
  - availability
  - production
related:
  - monitorización-de-extremos-de-salud
  - objetivo-de-nivel-de-servicio
  - señales-doradas
  - métricas-de-aplicación
  - lanzamiento-canario
  - manual-de-operaciones
  - seguimiento-de-excepciones
  - ingeniería-del-caos
---
# Monitorización sintética

## Resumen

La monitorización sintética ejecuta transacciones con script, conducidas por robots, contra un sistema en vivo a intervalos regulares y desde varias ubicaciones, y alerta cuando fallan o se ralentizan. Los scripts imitan lo que hacen las personas usuarias reales (iniciar sesión, buscar, añadir al carrito, pagar) y comprueban los resultados como lo haría una persona usuaria. Como el tráfico es artificial y constante, obtienes una señal incluso a las 3:00, cuando nadie está comprando, y la obtienes desde fuera de tu propia infraestructura.

## También conocido como

Monitorización de transacciones sintéticas (Synthetic Transaction Monitoring), monitorización activa (Active Monitoring) y monitorización proactiva (Proactive Monitoring). Algunos proveedores llaman a los scripts individuales «canarios» o «verificaciones de disponibilidad». El nombre de canario no tiene relación con el [Lanzamiento canario](../lanzamiento-canario/), que es una técnica de despliegue.

## Intención

Detectar los recorridos de las personas usuarias rotos o degradados de forma continua e independiente del tráfico real, desde el lado de la red de la persona usuaria, para que te enteres primero y puedas medir la disponibilidad incluso cuando nadie está usando el sistema.

## Problema

Una empresa de entradas vende localidades para conciertos. Sus paneles internos son exhaustivos: tasas de peticiones, tasas de error, CPU, latencia de la base de datos, todo en verde. Una noche, un certificado en el borde de la red de distribución de contenido vence para un solo nombre de host que sirve el bundle de JavaScript del checkout. Los servidores están bien y sus métricas lo dicen, porque las peticiones del bundle nunca les llegan. Los navegadores rechazan la conexión, el botón del checkout no hace nada y las ventas en Europa caen a cero mientras la persona ingeniera de guardia duerme.

El equipo se entera a las 8:00 por las redes sociales. Su monitorización vigilaba el sistema desde dentro, y el fallo estaba fuera de él: en el DNS, la CDN, un certificado, un script de terceros, el navegador. Incluso dentro del sistema, para las métricas basadas en el tráfico un periodo tranquilo parece igual que una caída. Si nadie compra entradas entre las 2:00 y las 6:00, una tasa de error calculada a partir de las peticiones reales no tiene nada que decir sobre si el checkout funciona.

Una verificación de [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) tampoco habría ayudado. Cada servidor respondía `/healthz` con `200 OK`. Los servidores estaban sanos; el recorrido estaba roto.

## Contexto y fuerzas

- **Las personas usuarias viven recorridos, no servicios.** Una compra toca el DNS, una CDN, un balanceador de carga, varios servicios, un proveedor de pagos y el navegador. Cualquiera se puede romper mientras los demás parecen estar bien.
- **El tráfico real es irregular.** Las horas de poco tráfico, las regiones nuevas y las funcionalidades poco usadas producen muy pocas peticiones para que las alertas basadas en el tráfico sean fiables.
- **Quieres saberlo antes que las personas usuarias.** Cada minuto entre un fallo y su detección es ingreso y confianza perdidos.
- **El tráfico sintético no es gratis.** Los scripts deben iniciar sesión, crear datos y a veces pagar. Esos datos tienen que aislarse, limpiarse y mantenerse fuera de los informes del negocio.
- **Los scripts son código que se pudre.** Un rediseño de la página del checkout rompe el script aunque el checkout funcione, lo que produce falsas alarmas.
- **Una sola ubicación de sondeo miente.** Un problema de red entre una sonda y tu sistema parece exactamente igual que una caída.

## Solución

Escribe scripts que realicen de punta a punta los recorridos de las personas usuarias más importantes, ejecútalos de forma programada desde varias ubicaciones geográficas fuera de tu infraestructura y trata los resultados como datos de monitorización: éxito o fallo, duración por paso y los detalles de cualquier fallo.

Los participantes son:

- **Script sintético**: una secuencia de pasos que actúan como una persona usuaria y hacen aserciones sobre lo que esa persona vería. Puede trabajar a nivel de API (peticiones HTTP y verificaciones de las respuestas) o controlar un [navegador headless](https://en.wikipedia.org/wiki/Headless_browser) real para detectar los fallos del front end.
- **Identidad y datos de prueba**: una cuenta dedicada, un producto de prueba y un método de pago de sandbox, marcados para que los pedidos se excluyan de los informes, de la preparación de pedidos y de la evaluación de fraude.
- **Programador y ubicaciones de sondeo**: ejecuta cada script cada uno a quince minutos desde varias regiones y redes.
- **Almacén de resultados**: registra el resultado y los tiempos de cada ejecución, paso y ubicación, como series temporales.
- **Regla de alerta**: llama a alguien solo cuando los fallos se confirman, por ejemplo dos fallos consecutivos desde al menos dos ubicaciones.
- **Artefactos**: capturas de pantalla, logs de red y cuerpos de respuesta capturados ante un fallo, para que quien responde pueda ver lo que vio el robot.

La monitorización sintética complementa la [monitorización de usuarios reales](https://en.wikipedia.org/wiki/Real_user_monitoring), que mide lo que viven las personas usuarias de verdad. Los datos de usuarios reales son la verdad de referencia sobre cómo se sienten las personas; los datos sintéticos son constantes, comparables y están disponibles antes de que llegue nadie.

## Estructura

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant P as Probe (eu-west)
    participant E as CDN and edge
    participant A as Ticketing API
    participant R as Result store
    participant L as Alerting
    S->>P: run "buy ticket" every 5 min
    P->>E: GET checkout page and assets
    E-->>P: 200, bundle loaded
    P->>A: log in, reserve seat, pay with test card
    A-->>P: order confirmed (test order)
    P->>A: cancel test order
    P->>R: success, step timings, location
    R->>L: evaluate rules across locations
    L-->>L: page if 2 locations fail twice in a row
```

El programador dispara el mismo script desde varias sondas. Cada sonda pasa por el mismo camino público que usa un cliente, incluidos el DNS, la CDN y TLS. Registra el resultado y las duraciones por paso, limpia lo que dejó e informa. Las alertas miran a través de las ubicaciones y las ejecuciones, así que una sola sonda inestable no despierta a nadie.

## Ejemplo

Este script en TypeScript comprueba el recorrido de «comprar una entrada» a nivel de API. Cronometra cada paso, aplica un timeout y un presupuesto de latencia por paso, siempre cancela el pedido de prueba y devuelve un resultado estructurado que un programador puede enviar a un backend de métricas.

```typescript
interface StepResult { name: string; ok: boolean; durationMs: number; error?: string }
interface RunResult { check: string; location: string; ok: boolean; startedAt: string; steps: StepResult[] }

class StepFailed extends Error {}

class SyntheticRun {
  readonly steps: StepResult[] = [];

  async step<T>(name: string, budgetMs: number, action: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      const value = await action(AbortSignal.timeout(budgetMs * 3));
      const durationMs = Math.round(performance.now() - started);
      const ok = durationMs <= budgetMs;
      this.steps.push({ name, ok, durationMs, error: ok ? undefined : `slow: ${durationMs} ms > ${budgetMs} ms` });
      return value;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.steps.push({ name, ok: false, durationMs, error: String(error) });
      throw new StepFailed(name);
    }
  }
}

async function expectJson<T>(response: Response, status: number): Promise<T> {
  if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
  return (await response.json()) as T;
}

export async function buyTicketCheck(baseUrl: string, location: string): Promise<RunResult> {
  const run = new SyntheticRun();
  const startedAt = new Date().toISOString();
  const headers = { "content-type": "application/json", "x-synthetic-check": "buy-ticket" };
  let token = "";
  let orderId: string | undefined;

  try {
    await run.step("load checkout page", 1_500, async (signal) => {
      const page = await fetch(new URL("/checkout", baseUrl), { signal });
      const html = await page.text();
      if (!page.ok || !html.includes('id="checkout-root"')) throw new Error("checkout page incomplete");
    });

    token = await run.step("log in", 800, async (signal) => {
      const res = await fetch(new URL("/api/sessions", baseUrl), {
        method: "POST", headers, signal,
        body: JSON.stringify({ email: "synthetic+eu@tickets.example", password: process.env.SYNTHETIC_PASSWORD }),
      });
      return (await expectJson<{ token: string }>(res, 201)).token;
    });

    const auth = { ...headers, authorization: `Bearer ${token}` };

    const hold = await run.step("reserve seat", 1_000, async (signal) => {
      const res = await fetch(new URL("/api/events/SYNTHETIC-SHOW/holds", baseUrl), {
        method: "POST", headers: auth, signal, body: JSON.stringify({ section: "TEST", quantity: 1 }),
      });
      return expectJson<{ holdId: string }>(res, 201);
    });

    orderId = await run.step("pay", 2_500, async (signal) => {
      const res = await fetch(new URL("/api/orders", baseUrl), {
        method: "POST", headers: auth, signal,
        body: JSON.stringify({ holdId: hold.holdId, paymentMethod: "test_visa_success" }),
      });
      const order = await expectJson<{ orderId: string; status: string }>(res, 201);
      if (order.status !== "confirmed") throw new Error(`order status ${order.status}`);
      return order.orderId;
    });
  } catch (error) {
    if (!(error instanceof StepFailed)) throw error;
  } finally {
    if (orderId) {
      // Cleanup is best effort and does not affect the check's verdict.
      await fetch(new URL(`/api/orders/${orderId}`, baseUrl), {
        method: "DELETE", headers: { ...headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
    }
  }

  return { check: "buy-ticket", location, ok: run.steps.length === 4 && run.steps.every((s) => s.ok), startedAt, steps: run.steps };
}
```

Un ejecutor pequeño ejecuta la verificación y convierte los resultados en métricas. La decisión de alertar vive en el sistema de monitorización, no en el script, para que pueda combinar los resultados de todas las ubicaciones.

```typescript
declare function emitGauge(name: string, value: number, tags: Record<string, string>): void;

async function runAndReport(): Promise<void> {
  const location = process.env.PROBE_LOCATION ?? "unknown";
  const result = await buyTicketCheck("https://tickets.example", location);
  const tags = { check: result.check, location };
  emitGauge("synthetic.success", result.ok ? 1 : 0, tags);
  for (const step of result.steps) {
    emitGauge("synthetic.step.duration_ms", step.durationMs, { ...tags, step: step.name });
  }
  if (!result.ok) console.error(JSON.stringify(result)); // shipped to logs with the failing step
}

await runAndReport();
```

La regla de alerta, definida en el sistema de monitorización, podría decir: llama a alguien cuando `synthetic.success` para `buy-ticket` sea 0 en al menos dos ubicaciones durante dos ejecuciones consecutivas. Una versión del mismo script basada en navegador, escrita con una herramienta como Playwright, también habría detectado el certificado vencido en el host de los recursos, porque el navegador no habría logrado cargar el bundle.

## Cuándo usarlo

- Tienes unos cuantos recorridos críticos (registro, inicio de sesión, búsqueda, checkout, pago) cuyo fallo cuesta dinero o confianza de inmediato.
- El tráfico es bajo o irregular, así que las tasas de error de usuarios reales son demasiado ruidosas para alertar en algunas horas o regiones.
- Gran parte del camino de entrega está fuera de tus servidores: DNS, CDN, certificados TLS, scripts de terceros, proveedores de identidad.
- Necesitas verificar una entrega o una conmutación por error en producción justo después de que ocurra, antes de que lleguen los clientes.
- Tienes compromisos externos de disponibilidad y quieres una medición independiente desde el lado del cliente.

## Cuándo no usarlo

- Como la única medida de la experiencia de las personas usuarias. Un puñado de caminos con script desde centros de datos no puede representar la variedad de dispositivos, redes y datos reales; combínala con la monitorización de usuarios reales y con un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/) basado en el tráfico real.
- Para recorridos con efectos secundarios irreversibles que no puedes aislar: movimientos de dinero real, correos a clientes reales, envíos físicos. Arregla primero el aislamiento.
- Como reemplazo de las pruebas automatizadas en el pipeline. Las verificaciones sintéticas detectan lo que se rompe en producción; son un mal lugar para descubrir bugs de lógica.
- Para comprobar la salud interna de una instancia para un balanceador de carga. Eso es el [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/).
- Cuando el equipo no va a mantener los scripts. Una verificación que falla después de cada rediseño enseña a la gente a ignorarla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta los fallos antes de que las personas usuarias informen de ellos, incluso en horas tranquilas | Los scripts se rompen cuando cambian la interfaz o la API, lo que produce falsas alarmas |
| Ejercita el camino externo completo: DNS, CDN, TLS, terceros | Cubre solo los caminos que pusiste en script, con solo los datos que elegiste |
| Una línea base constante y comparable de latencia y disponibilidad por región | Las cuentas y los pedidos de prueba deben aislarse de los datos del negocio y de los sistemas de fraude |
| Verifica las entregas y las conmutaciones por error de inmediato | Las ubicaciones de sondeo son centros de datos, no redes ni dispositivos de usuarios reales |
| Independiente de tu propio pipeline de telemetría, así que sigue funcionando cuando ese pipeline falla | Añade coste por ejecución, sobre todo para las verificaciones con navegador de alta frecuencia |

La tensión central está entre el realismo y la fiabilidad de la señal. Un script de navegador que recorre todo el checkout es la verificación más realista que puedes escribir, y también la más frágil. Una petición simple a la API es estable y barata, y se pierde los fallos del front end. La mayoría de los equipos se quedan con un conjunto en capas: verificaciones de API frecuentes y baratas para la disponibilidad, y recorridos de navegador menos frecuentes para los pocos flujos que más importan, con alertas que requieren acuerdo entre ubicaciones antes de llamar a nadie.

## Notas de implementación

- **Sondea desde fuera.** Ejecuta las sondas desde redes que no controlas, o al menos desde otra región y otro proveedor de nube que producción, para que tu propia caída no silencie tu monitorización.
- **Exige acuerdo antes de llamar a alguien.** Dos fallos seguidos desde dos o más ubicaciones es una regla común. Los fallos de una sola ubicación funcionan mejor como tickets o anotaciones en el panel.
- **Marca el tráfico sintético.** Envía un encabezado o usa cuentas conocidas para que la analítica, la facturación, la evaluación de fraude y la preparación de pedidos lo ignoren, y para que los logs lo puedan filtrar.
- **Limpia en `finally`.** Cancela los pedidos, libera las localidades y borra los datos creados incluso cuando la verificación falla, o los datos de prueba se acumulan y cambian el comportamiento.
- **Mantén los secretos fuera de los scripts.** Carga las credenciales de prueba desde un almacén de secretos, y dale a la cuenta sintética los permisos más estrechos posibles.
- **Captura artefactos ante los fallos.** Las capturas de pantalla, los archivos HAR y los cuerpos de respuesta le ahorran minutos a quien responde. Enlaza la verificación que falla con el [Manual de operaciones](../manual-de-operaciones/) correspondiente.
- **Versiona los scripts junto con la aplicación.** Cuando cambie la página del checkout, el pull request que la cambia debería actualizar la verificación. Algunos equipos ejecutan los mismos scripts de recorrido como pruebas de punta a punta en el pipeline y como verificaciones sintéticas en producción.
- **Vigila también las tendencias de latencia.** Un paso que crece poco a poco de 400 a 900 milisegundos a lo largo de un mes es una advertencia que las alertas de pasa o falla no te van a dar.
- **Cuida la carga.** Una verificación cada minuto desde diez ubicaciones son 14 400 ejecuciones al día. Asegúrate de que las dependencias, como los sandboxes de pagos, permitan ese volumen.

## Usos conocidos

- Amazon CloudWatch Synthetics ejecuta «canarios» con script escritos en Node.js o Python, incluidas verificaciones basadas en navegador.
- Azure Monitor Application Insights ofrece pruebas de disponibilidad que sondean URLs desde varias regiones de Azure.
- Google Cloud Monitoring ofrece verificaciones de disponibilidad para endpoints HTTP, HTTPS y TCP desde varias ubicaciones.
- Datadog Synthetic Monitoring, Checkly y Grafana Cloud Synthetic Monitoring ejecutan verificaciones de API y de navegador; Checkly construye sus verificaciones de navegador sobre Playwright.
- Los servicios de monitorización de sitios web como Pingdom y UptimeRobot popularizaron las verificaciones externas sencillas de disponibilidad.

## Patrones relacionados

- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): comprueba si una instancia dice que está sana; la monitorización sintética comprueba si una persona usuaria puede completar un recorrido.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): las tasas de éxito sintéticas pueden servir como indicador de disponibilidad, sobre todo para los servicios de poco tráfico.
- [Señales doradas](../señales-doradas/): la vista interna de la latencia, el tráfico, los errores y la saturación; las verificaciones sintéticas son la vista externa.
- [Métricas de aplicación](../métricas-de-aplicación/): los resultados sintéticos se registran y se alertan como cualquier otra métrica.
- [Lanzamiento canario](../lanzamiento-canario/): sin relación pese al vocabulario compartido, pero las verificaciones sintéticas contra el grupo canario son una buena barrera de entrega.
- [Seguimiento de excepciones](../seguimiento-de-excepciones/): cuando una verificación sintética falla, el rastreador a menudo tiene la excepción del lado del servidor que la explica.
- [Manual de operaciones](../manual-de-operaciones/): cada verificación sintética que llama a alguien debería enlazar a uno.
- [Ingeniería del caos](../ingeniería-del-caos/): las verificaciones sintéticas son una señal cómoda del estado estable para los experimentos.

## Referencias y lecturas adicionales

- Wikipedia, «Synthetic monitoring». <https://en.wikipedia.org/wiki/Synthetic_monitoring>
- Wikipedia, «Website monitoring». <https://en.wikipedia.org/wiki/Website_monitoring>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 6, «Monitoring Distributed Systems», que contrasta la monitorización de caja negra y la de caja blanca. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo «Monitoring». <https://sre.google/workbook/monitoring/>
- Amazon Web Services, «Synthetic monitoring (canaries)», Amazon CloudWatch User Guide. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Microsoft, «Application Insights availability tests», documentación de Azure Monitor. <https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability-overview>
- Google Cloud, documentación de Cloud Monitoring sobre las verificaciones de disponibilidad. <https://cloud.google.com/monitoring/uptime-checks>
- Datadog, documentación de «Synthetic Monitoring». <https://docs.datadoghq.com/synthetics/>
- Wikipedia, «Real user monitoring». <https://en.wikipedia.org/wiki/Real_user_monitoring>
