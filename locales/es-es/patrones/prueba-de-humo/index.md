---
title: Prueba de humo
slug: prueba-de-humo
category: testing
kind: pattern
summary: Ejecuta un conjunto pequeño y rápido de verificaciones justo después de un build o un despliegue que responda una sola pregunta, «¿esto funciona en lo fundamental?», antes de que alguien le dedique más tiempo.
aliases:
  - Prueba de verificación del build
  - Prueba de verificación del despliegue
  - Prueba de confianza
  - Smoke Test
  - Build Verification Test
  - Deployment Verification Test
  - Confidence Test
tags:
  - deployment
  - continuous-delivery
  - release-engineering
  - verification
related:
  - pipeline-de-despliegue
  - entrega-continua
  - monitorización-sintética
  - monitorización-de-extremos-de-salud
  - lanzamiento-canario
  - despliegue-azul-verde
  - pirámide-de-pruebas
  - integración-continua
---
# Prueba de humo

## Resumen

Una prueba de humo es una suite corta y superficial que ejercita los caminos más importantes de un sistema recién construido o recién desplegado y detiene todo si fallan. No intenta encontrar bugs sutiles. Intenta encontrar, en un minuto o dos, los catastróficos (la aplicación no arranca, la contraseña de la base de datos está mal, la página de inicio de sesión devuelve `500`). Pasar una prueba de humo le gana al build el derecho a pruebas más profundas o a tráfico real.

## También conocido como

Prueba de verificación del build (build verification test, BVT), prueba de verificación del despliegue (deployment verification test), prueba de confianza (confidence test) y verificación posterior al despliegue (post-deployment check). «Prueba de cordura» (sanity test) se usa a menudo como sinónimo, aunque muchas personas que prueban la reservan para una verificación estrecha de un área cambiada recientemente.

## Intención

Detectar los fallos burdos que lo detienen todo tan pronto y tan barato como sea posible, para que los builds rotos nunca lleguen a las etapas de prueba más largas y los despliegues rotos nunca reciban (ni sigan recibiendo) tráfico de las personas usuarias.

## Problema

Tu equipo despliega el servicio de pedidos a producción mediante un pipeline de [entrega continua](https://en.wikipedia.org/wiki/Continuous_delivery) que ejecuta las pruebas unitarias, después una suite de extremo a extremo de 40 minutos en staging y después un despliegue gradual a producción. El martes, un cambio de configuración renombra una variable de entorno. Todas las pruebas pasan, porque los entornos de prueba fijan la variable mediante un mecanismo distinto. El despliegue termina, el proceso arranca y la sonda de disponibilidad (que solo verifica que el servidor HTTP esté escuchando) informa de que todo está sano. Después el servicio responde cada petición de pedido con `500` porque no puede llegar a la base de datos de pagos. Los clientes lo notan antes que tu monitorización.

Una semana antes hubo un fallo distinto: una actualización de dependencias rompió el arranque de la aplicación de una forma que solo apareció después de empaquetar el build. La suite de staging de 40 minutos se ejecutó de todas formas, y cada una de sus 600 pruebas falló con el mismo error de conexión. Cuarenta minutos de cómputo y un muro confuso de rojo te dijeron lo que una verificación de diez segundos te habría dicho.

Ambos problemas tienen la misma forma. El sistema estaba roto de una manera básica, nada verificó lo básico en el entorno real, y la maquinaria cara se ejecutó sobre un build que nunca iba a funcionar.

## Contexto y fuerzas

- **La velocidad importa más que la profundidad.** La verificación se ejecuta en cada build o en cada despliegue, a menudo mientras las personas usuarias esperan o un despliegue está en pausa. Los minutos cuentan.
- **Los fallos específicos del entorno son comunes.** La configuración, los secretos, la política de red, los certificados, las migraciones y los feature flags difieren por entorno, y las pruebas unitarias no pueden verlos.
- **Cada verificación que añades hace más lenta la compuerta.** Una suite de humo que crece hasta convertirse en una suite de regresión pierde la razón por la que existe.
- **Las verificaciones en producción deben ser seguras.** Las pruebas de humo contra producción no pueden realizar pedidos reales, cobrar tarjetas reales ni contaminar la analítica.
- **Las falsas alarmas erosionan la confianza.** Una prueba de humo intermitente que bloquea despliegues termina desactivada o ignorada.
- **La prueba debe hablar por la persona usuaria.** «El proceso está en ejecución» no es lo mismo que «un cliente puede completar la compra».

## Solución

Elige un puñado de verificaciones que, juntas, demuestren que el sistema está básicamente vivo y bien conectado. Córrelas como un paso automatizado y bloqueante en dos momentos: justo después de empaquetar un build (antes de las etapas de prueba más largas) y justo después de cada despliegue a cada entorno (antes de que el tráfico cambie o mientras cambia). Si cualquier verificación falla, detente: haz fallar el pipeline, detén el despliegue o revierte.

Las buenas verificaciones de humo comparten rasgos:

- **Amplias y superficiales.** Tocan cada componente principal una vez: la capa web responde, la API autentica, la base de datos es alcanzable con las credenciales desplegadas, la cola acepta un mensaje, una integración crítica con un tercero responde.
- **De extremo a extremo a través de los puntos de entrada reales.** Llaman al sistema como lo hace una persona usuaria o un cliente, a través de la URL pública y el balanceador de carga, no picando funciones internas.
- **Mayormente de lectura y seguras frente a efectos secundarios.** Prefiere las lecturas. Donde una escritura sea esencial, usa un tenant de prueba dedicado o un indicador de simulacro (dry-run), y limpia después.
- **Rápidas, con timeouts estrictos.** Toda la suite debería terminar en segundos o en un par de minutos.
- **Salida clara.** Un fallo nombra la verificación, la URL y lo que salió mal, para que la persona ingeniera de guardia no tenga que escarbar.

Los participantes son:

- **Suite de humo**: las verificaciones, versionadas junto con la aplicación.
- **Ejecutor**: un programa pequeño en el pipeline que ejecuta la suite contra un entorno objetivo y devuelve un código de salida de éxito o de fallo.
- **Compuerta**: el paso del pipeline o el controlador de despliegue que bloquea la promoción o dispara la reversión ante un fallo.
- **Entorno objetivo**: el artefacto recién construido o las instancias recién desplegadas.

## Estructura

```mermaid
flowchart LR
    B[Build and package] --> S1{Build smoke test}
    S1 -->|fail| X1[Stop pipeline]
    S1 -->|pass| T[Full test stages]
    T --> D[Deploy to environment]
    D --> S2{Deployment smoke test}
    S2 -->|fail| X2[Halt rollout or roll back]
    S2 -->|pass| L[Shift traffic, continue]
```

La primera compuerta detecta los builds que no pueden arrancar o que están mal conectados, antes de que las etapas de prueba lentas pierdan tiempo con ellos. La segunda compuerta detecta los fallos específicos del entorno: secretos faltantes, migraciones fallidas, rutas de red rotas. En un [Despliegue azul-verde](../despliegue-azul-verde/), la segunda compuerta se ejecuta contra el entorno inactivo antes de que el enrutador cambie. En un [Lanzamiento canario](../lanzamiento-canario/), se ejecuta contra el canario antes de que lo alcance cualquier persona usuaria real, y después el análisis del canario toma el relevo.

## Ejemplo

Este ejecutor recorre una lista de verificaciones contra una URL base con timeouts por verificación, las ejecuta de forma concurrente y termina con un código distinto de cero ante cualquier fallo. Está pensado para llamarse desde un paso del pipeline justo después del despliegue.

```typescript
interface SmokeCheck {
  name: string;
  run: (ctx: SmokeContext) => Promise<void>; // throw to fail
  timeoutMs?: number;
}

interface SmokeContext {
  baseUrl: string;
  token: string;
  request: (path: string, init?: RequestInit) => Promise<Response>;
}

interface CheckResult { name: string; ok: boolean; ms: number; error?: string }

class SmokeFailure extends Error {}

function expectStatus(response: Response, expected: number, what: string): void {
  if (response.status !== expected) {
    throw new SmokeFailure(`${what}: expected ${expected}, got ${response.status}`);
  }
}

async function runCheck(check: SmokeCheck, ctx: SmokeContext): Promise<CheckResult> {
  const started = performance.now();
  const timeoutMs = check.timeoutMs ?? 5_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check.run(ctx),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SmokeFailure(`timed out after ${timeoutMs} ms`)), timeoutMs);
      }),
    ]);
    return { name: check.name, ok: true, ms: Math.round(performance.now() - started) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name: check.name, ok: false, ms: Math.round(performance.now() - started), error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function runSmokeSuite(baseUrl: string, token: string, checks: SmokeCheck[]): Promise<boolean> {
  const ctx: SmokeContext = {
    baseUrl,
    token,
    request: (path, init) =>
      fetch(new URL(path, baseUrl), {
        ...init,
        headers: { authorization: `Bearer ${token}`, "x-smoke-test": "true", ...init?.headers },
        signal: AbortSignal.timeout(4_000),
      }),
  };
  const results = await Promise.all(checks.map((check) => runCheck(check, ctx)));
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(36)} ${String(r.ms).padStart(5)} ms${r.error ? `  ${r.error}` : ""}`);
  }
  return results.every((r) => r.ok);
}
```

Las verificaciones en sí son específicas del servicio de pedidos. Cada una toca una parte crítica del sistema a través del punto de entrada público. La verificación de pedidos usa un tenant dedicado a las pruebas de humo y un indicador de simulacro, así que valida todo el camino de escritura sin crear un pedido real.

```typescript
const orderServiceChecks: SmokeCheck[] = [
  {
    name: "storefront home page renders",
    run: async ({ request }) => {
      const response = await request("/");
      expectStatus(response, 200, "GET /");
      if (!(await response.text()).includes('data-app="storefront"')) {
        throw new SmokeFailure("home page did not contain the storefront root element");
      }
    },
  },
  {
    name: "deployed version matches expected",
    run: async ({ request }) => {
      const response = await request("/meta/version");
      expectStatus(response, 200, "GET /meta/version");
      const { commit } = (await response.json()) as { commit: string };
      const expected = process.env.EXPECTED_COMMIT;
      if (expected && commit !== expected) throw new SmokeFailure(`serving ${commit}, expected ${expected}`);
    },
  },
  {
    name: "catalog reads from the database",
    run: async ({ request }) => {
      const response = await request("/api/products?limit=1");
      expectStatus(response, 200, "GET /api/products");
      const body = (await response.json()) as { items: unknown[] };
      if (body.items.length === 0) throw new SmokeFailure("catalog returned no products");
    },
  },
  {
    name: "order placement path validates (dry run)",
    timeoutMs: 8_000,
    run: async ({ request }) => {
      const response = await request("/api/orders?dryRun=true", {
        method: "POST",
        headers: { "content-type": "application/json", "x-tenant": "smoke-test" },
        body: JSON.stringify({ items: [{ sku: "SMOKE-001", quantity: 1 }], paymentMethod: "test-card" }),
      });
      expectStatus(response, 200, "POST /api/orders?dryRun=true");
    },
  },
];

const baseUrl = process.env.SMOKE_BASE_URL ?? "https://orders.staging.example.com";
const token = process.env.SMOKE_TOKEN ?? "";
const passed = await runSmokeSuite(baseUrl, token, orderServiceChecks);
process.exitCode = passed ? 0 : 1;
```

Dos detalles importan. La verificación de versión demuestra que el balanceador de carga está enrutando hacia el build nuevo y no hacia una instancia antigua, que es una forma sorprendentemente común en que un despliegue «exitoso» resulta ser una mentira. Y el encabezado `x-smoke-test` permite que el servicio excluya estas peticiones de la analítica del negocio y de los límites de tasa.

## Cuándo usarlo

- Después de cada build, antes de las etapas lentas de integración o de extremo a extremo, para no perder tiempo con builds que ni siquiera pueden arrancar.
- Después de cada despliegue a cada entorno, incluida producción, como compuerta automatizada para la promoción o el cambio de tráfico.
- Antes de cambiar el tráfico en un despliegue azul-verde o antes de exponer un canario a las personas usuarias.
- Después de cambios de infraestructura (rotación de certificados, política de red, conmutación por error de la base de datos) que no implican un cambio de código pero pueden romper lo básico.
- Al entregar un build a un equipo de pruebas manuales, para que no pierda un día con un build que llegó muerto.

## Cuándo no usarlo

- Como reemplazo de una suite de regresión real. Una prueba de humo que pasa te dice que el sistema está vivo, no que es correcto.
- Como tu monitorización de producción. Una prueba de humo se ejecuta una vez por despliegue; las verificaciones continuas desde fuera le corresponden a la [Monitorización sintética](../monitorización-sintética/).
- Como sonda de vida o de disponibilidad. Los orquestadores las llaman cada pocos segundos; deben ser baratas y no deben depender de los servicios de los que dependes, como sí debería hacerlo una prueba de humo. Ver [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/).
- Cuando la única forma de ejercitar un camino crítico es una escritura con efectos secundarios en el mundo real (envíos, pagos, correos) y no tienes un tenant de prueba ni un modo de simulacro. Construye primero esa capacidad en lugar de ejecutar pruebas de humo inseguras.
- Cuando la suite ya pasa de unos cuantos minutos. En ese punto es una suite de regresión disfrazada: divídela.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta en segundos los fallos catastróficos y específicos del entorno | Es superficial por diseño, así que se le escapan la mayoría de los bugs reales |
| Ahorra el coste de ejecutar etapas de prueba largas sobre builds muertos | Necesita tenants de prueba, indicadores de simulacro o endpoints seguros en producción |
| Da un sí o un no claro y automatizado para los despliegues y las reversiones | Las verificaciones intermitentes bloquean los despliegues y erosionan rápido la confianza |
| Verifica la configuración, los secretos y las rutas de red reales | Presión constante para añadir «solo una verificación más» hasta que resulta lenta |
| Barata de escribir y fácil de entender | Puede crear una falsa confianza si los equipos la confunden con una cobertura completa |

La tensión central está entre la amplitud y la velocidad. Cada verificación que añades hace la compuerta más informativa y más lenta, y las pruebas de humo solo se ganan su lugar siendo lo bastante rápidas para ejecutarse en cada despliegue sin que nadie les guarde rencor. Limita la suite a los fallos que harían inútil la versión (no puede arrancar, no puede llegar a los datos, no puede autenticar, no puede realizar la acción central) y envía todo lo demás a la suite de [pruebas de regresión](https://en.wikipedia.org/wiki/Regression_testing) o a la monitorización.

## Notas de implementación

- **Versiona la suite junto con la aplicación.** Las funciones críticas nuevas traen su propia verificación de humo en el mismo cambio.
- **Ejecútala contra el punto de entrada público.** Pasar por el DNS, el TLS, el balanceador de carga y el gateway es justamente el punto; ahí es donde viven las roturas específicas del entorno.
- **Verifica la versión.** Expón el commit o el número de build y afirma sobre él, para saber que el código nuevo es el que respondió.
- **Usa identidades dedicadas.** Un usuario y un tenant para pruebas de humo, con permisos limitados a lo que las verificaciones necesitan, mantienen limpios los datos de producción y limitan el daño si se filtra el token.
- **Reintenta una vez, como mucho.** Un reintento absorbe un tropiezo de arranque en frío. Más reintentos esconden problemas reales y hacen más lenta la compuerta.
- **Conecta los fallos con una acción.** Una prueba de humo posterior al despliegue que falla debería detener o revertir el despliegue de forma automática, no solo publicar un mensaje.
- **Distínguela de las pruebas de cordura.** En el uso común, una prueba de humo es amplia y superficial a lo largo de todo el sistema, mientras que una prueba de cordura es estrecha y verifica un área después de una corrección específica. Ambas son rápidas; responden preguntas distintas.
- **Reutiliza las verificaciones.** Los mismos recorridos programados a menudo sirven como buenas sondas de [Monitorización sintética](../monitorización-sintética/). Comparte el código, pero ejecuta la monitorización de forma programada y con sus propias alertas, en lugar de colgarlo de los despliegues.
- **Ten presente la pirámide.** En la [Pirámide de pruebas](../pirámide-de-pruebas/), las pruebas de humo son una rebanada delgada en la parte de arriba: pocas, de extremo a extremo y, a propósito, no el lugar donde intentas obtener cobertura.

## Usos conocidos

- Steve McConnell describió en los años noventa la práctica del «build diario y prueba de humo» en Microsoft y en otros lugares, donde el build de cada día tenía que pasar una prueba de humo antes de considerarse utilizable.
- El pipeline de despliegue de Jez Humble y David Farley incluye como paso estándar pruebas de humo que se ejecutan contra cada entorno después del despliegue.
- Helm, de Kubernetes, admite pruebas de charts (`helm test`), que se usan comúnmente para ejecutar verificaciones de humo posteriores a la instalación contra una release.
- Spinnaker y Argo Rollouts permiten que un despliegue ejecute trabajos de verificación o pasos de análisis y revierta de forma automática cuando fallan.
- Los flujos de despliegue de Azure Pipelines y de GitHub Actions comúnmente incluyen un trabajo de verificación posterior al despliegue que sirve de compuerta para los entornos siguientes.

## Patrones relacionados

- [Pipeline de despliegue](../pipeline-de-despliegue/): las pruebas de humo son las compuertas baratas entre sus etapas.
- [Entrega continua](../entrega-continua/): depende de verificaciones automatizadas posteriores al despliegue para que las entregas frecuentes sean seguras.
- [Integración continua](../integración-continua/): una prueba de humo del build mantiene fiable el build de la línea principal.
- [Monitorización sintética](../monitorización-sintética/): ejecuta de forma continua verificaciones programadas parecidas contra producción; las pruebas de humo se ejecutan una vez por despliegue.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): un endpoint que la plataforma consulta constantemente; una prueba de humo ejercita una vez los caminos reales de las personas usuarias.
- [Lanzamiento canario](../lanzamiento-canario/): una prueba de humo es la primera compuerta de un canario, antes del análisis estadístico del canario.
- [Despliegue azul-verde](../despliegue-azul-verde/): aplica la prueba de humo al entorno inactivo antes de cambiarle el tráfico.
- [Pirámide de pruebas](../pirámide-de-pruebas/): las pruebas de humo son una parte pequeña y deliberada de la capa superior.

## Referencias y lecturas adicionales

- Wikipedia, «Smoke testing (software)». <https://en.wikipedia.org/wiki/Smoke_testing_(software)>
- Steve McConnell, «Daily Build and Smoke Test», *IEEE Software*, vol. 13, núm. 4, 1996.
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Incluye el build diario y la prueba de humo como una buena práctica.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Martin Fowler, «Continuous Integration», martinfowler.com. <https://martinfowler.com/articles/continuousIntegration.html>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Microsoft, «Health Endpoint Monitoring pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Danilo Sato, «CanaryRelease», martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
