---
title: Falla rápido
slug: falla-rápido
category: principles
kind: principle
summary: Detecta los errores lo antes posible y detente con una falla clara y visible en lugar de continuar en un estado malo.
aliases:
  - Fallar rápido
  - Falla pronto
  - Fail Fast
  - Fail-fast
  - Crash early
tags:
  - error-handling
  - assertions
  - debugging
  - reliability
related:
  - ocultamiento-de-errores
  - diseño-por-contrato
  - déjalo-fallar
  - principio-de-robustez
  - analiza-no-valides
  - interruptor-automático
  - valores-predeterminados-a-prueba-de-fallos
  - introducir-aserción
---
# Falla rápido

## Resumen

Falla rápido significa que cuando tu código detecta algo mal, se detiene ahí mismo y lo notifica en voz alta, en lugar de adivinar, sustituir un valor por defecto o seguir adelante. Un fallo cerca de su causa, con un mensaje preciso, lleva minutos en corregirse. El mismo defecto, descubierto horas después como datos corruptos o un síntoma extraño tres módulos más allá, puede llevar días. Fallar rápido no reduce la cantidad de errores que escribes; los hace baratos de encontrar.

## Enunciado

Jim Shore, en su columna de *IEEE Software* de 2004 «Fail Fast», lo describe así: cuando ocurre un problema, un sistema que falla rápido falla de inmediato y de forma visible. Lo contrasta con «fallar lento»: software que rodea un problema de forma automática, sigue funcionando y luego falla de maneras extrañas más adelante.

The Pragmatic Programmer plantea un consejo muy cercano como «Crash Early» (revienta pronto): un programa muerto normalmente hace mucho menos daño que uno lisiado.

## Origen

El término viene del diseño de sistemas, donde un [sistema de fallo rápido](https://en.wikipedia.org/wiki/Fail-fast_system) es uno que notifica un fallo en su interfaz de inmediato en lugar de intentar continuar un proceso posiblemente defectuoso. El trabajo de Jim Gray sobre sistemas tolerantes a fallos en Tandem en los ochenta se apoyó en esto: los componentes que se detienen limpiamente cuando detectan un error interno permiten que el resto del sistema detecte el fallo y tome el control.

La columna de Shore de 2004, en el departamento «Design» de Martin Fowler en *IEEE Software*, llevó la idea al código de aplicación cotidiano. Su ejemplo recurrente es un método que lee un ajuste `maxConnections` de un archivo de configuración. La versión «robusta» devuelve un valor por defecto de 10 cuando falta la propiedad. Si un error tipográfico en el archivo de configuración oculta el ajuste real, el sistema se ejecuta en silencio con el valor equivocado, y alguien lo descubre semanas después como una lentitud misteriosa. La versión que falla rápido lanza una excepción que nombra la propiedad y el archivo, y el error tipográfico se encuentra en el momento en que arranca el sistema. Shore sostiene después que las [aserciones](https://en.wikipedia.org/wiki/Assertion_(software_development)) son la herramienta clave, que sus mensajes deberían incluir la información necesaria para corregir el problema y que un manejador global de errores debería capturar los fallos en el nivel superior para que fallar rápido no signifique un cierre abrupto y poco amable para las personas usuarias.

La idea aparece en muchos otros lugares: los iteradores «fail-fast» de Java, que lanzan `ConcurrentModificationException` cuando una colección se modifica durante la iteración en lugar de devolver resultados impredecibles; el [Diseño por contrato](../diseño-por-contrato/) de Bertrand Meyer, donde las violaciones de precondiciones detienen la ejecución en la llamada que rompió el contrato; y la filosofía «let it crash» de Erlang, de la que se habla más abajo.

## Explicación

Cada defecto tiene una causa y un síntoma. La distancia entre ellos, en tiempo y en código, determina lo difícil que es corregir el defecto. Fallar rápido reduce esa distancia.

Piensa en lo que pasa cuando el código es «indulgente». Una función recibe `undefined` donde esperaba un ID de cliente, así que usa una cadena vacía. La cadena vacía fluye hacia una consulta que no devuelve filas, así que un informe muestra cero ingresos para ese cliente. Una analista de finanzas lo nota una semana después. Nadie puede saber por el informe cuál de una docena de servicios produjo el ID vacío. Si la primera función hubiera lanzado `TypeError: customerId is required (order 8812, source: import job)`, la corrección habría sido obvia e inmediata.

Fallar rápido tiene varias partes:

- **Verifica las suposiciones en las fronteras.** Valida la configuración al arrancar, los argumentos en los puntos de entrada públicos y los datos externos cuando llegan.
- **Prefiere las excepciones a los valores por defecto silenciosos** para las condiciones que indican un defecto o una mala configuración.
- **Haz que los estados ilegales sean imposibles o detectables de inmediato.** Los constructores que se niegan a construir objetos inválidos fallan rápido de forma permanente.
- **Escribe los mensajes para la persona que tiene que corregirlo.** Incluye el valor, la expectativa y el contexto. La traza de la pila ya te dice dónde.
- **Captura arriba, no en medio.** Un manejador de nivel superior por solicitud, trabajo o mensaje registra el fallo, devuelve un error limpio y mantiene el proceso atendiendo el resto del trabajo.

Falla rápido trata de los defectos y los estados inválidos, no de cada camino infeliz. Un cliente que introduce una tarjeta caducada es un resultado de negocio esperado; devuelve un resultado y muestra un mensaje útil. Un importe de pago `NaN` que llega al código de cobro es un error; detente.

También vale la pena separar el principio de los patrones de resiliencia en tiempo de ejecución que toman prestada la frase. Un [Interruptor automático](../interruptor-automático/) «falla rápido» al rechazar las llamadas a una dependencia que se sabe caída; eso trata de ahorrar recursos durante una interrupción, no de exponer defectos. [Déjalo fallar](../déjalo-fallar/) es una arquitectura de Erlang donde los supervisores reinician los procesos que fallan; se apoya en fallar rápido dentro de cada proceso y añade una estructura de recuperación alrededor.

## Ejemplo

Un servicio de facturación necesita configuración al arrancar y calcula las líneas de las facturas. La versión que falla lento parece amigable.

```typescript
// Fails slowly: every problem is papered over.
const config = {
  taxRate: Number(process.env.TAX_RATE) || 0,          // typo in env var => no tax charged
  currency: process.env.CURRENCY ?? "USD",
  paymentApiUrl: process.env.PAYMENT_API_URL ?? "",    // empty => every charge fails later
};

function lineTotalCents(unitPriceCents: number, quantity: number): number {
  return Math.round(unitPriceCents * (quantity || 1) * (1 + config.taxRate)); // 0 quantity becomes 1
}
```

Si `TAX_RATE` está mal escrito en un manifiesto de despliegue, el servicio arranca, pasa su verificación de salud y factura a los clientes sin impuestos durante un mes. Una cantidad de cero, que señala un error anterior en la cadena, se convierte en silencio en uno.

La versión que falla rápido verifica todo una sola vez, en los bordes, con mensajes que apuntan directo a la corrección.

```typescript
class ConfigurationError extends Error {
  override name = "ConfigurationError";
}

function assert(condition: unknown, message: () => string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message()}`);
}

function requireEnv(env: Record<string, string | undefined>, key: string): string {
  const value = env[key];
  if (value === undefined || value.trim() === "") {
    throw new ConfigurationError(`Missing required environment variable ${key}`);
  }
  return value;
}

interface BillingConfig {
  readonly taxRate: number;
  readonly currency: "USD" | "EUR";
  readonly paymentApiUrl: URL;
}

function loadBillingConfig(env: Record<string, string | undefined>): BillingConfig {
  const rawRate = requireEnv(env, "TAX_RATE");
  const taxRate = Number(rawRate);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.5) {
    throw new ConfigurationError(`TAX_RATE must be a number between 0 and 0.5, got "${rawRate}"`);
  }

  const currency = requireEnv(env, "CURRENCY");
  if (currency !== "USD" && currency !== "EUR") {
    throw new ConfigurationError(`CURRENCY must be USD or EUR, got "${currency}"`);
  }

  let paymentApiUrl: URL;
  try {
    paymentApiUrl = new URL(requireEnv(env, "PAYMENT_API_URL"));
  } catch (cause) {
    throw new ConfigurationError("PAYMENT_API_URL is not a valid URL", { cause });
  }

  return Object.freeze({ taxRate, currency, paymentApiUrl });
}

function lineTotalCents(config: BillingConfig, unitPriceCents: number, quantity: number): number {
  assert(Number.isSafeInteger(unitPriceCents) && unitPriceCents >= 0,
    () => `unitPriceCents must be a non-negative integer, got ${unitPriceCents}`);
  assert(Number.isSafeInteger(quantity) && quantity > 0,
    () => `quantity must be a positive integer, got ${quantity}`);
  return Math.round(unitPriceCents * quantity * (1 + config.taxRate));
}

// Startup: refuse to run with bad configuration.
declare const env: Record<string, string | undefined>;
declare function startServer(config: BillingConfig): void;

let config: BillingConfig;
try {
  config = loadBillingConfig(env);
} catch (error) {
  console.error(`Billing service cannot start: ${(error as Error).message}`);
  throw error; // the deployment fails its readiness check; the old version keeps serving
}
startServer(config);

// Per request: a top-level handler turns a defect into a clean 500 and an alert.
async function handleInvoiceRequest(run: () => Promise<unknown>): Promise<{ status: number; body: unknown }> {
  try {
    return { status: 200, body: await run() };
  } catch (error) {
    console.error("invoice request failed", error); // reported to exception tracking
    return { status: 500, body: { error: "internal_error" } };
  }
}
```

El `TAX_RATE` mal escrito ahora detiene el despliegue en el primer minuto con un mensaje que nombra la variable. Una cantidad de cero lanza un error en la línea que la recibió, con el valor en el mensaje. Y como los fallos se capturan una sola vez en la parte superior de cada solicitud, una solicitud mala devuelve un error limpio mientras el servicio sigue atendiendo las demás.

## Cuándo usarlo

- Al cargar la configuración, los secretos y las banderas de funcionalidades al arrancar.
- En las funciones y los constructores públicos, donde los argumentos inválidos indican un error en quien llama.
- En las invariantes dentro de los objetos de dominio: un saldo negativo, un pedido sin líneas, una transición de estado que debería ser imposible.
- En los entornos de desarrollo y de pruebas, donde cada fallo temprano es un informe de error barato.
- En las canalizaciones de datos, donde un registro malo que se propaga en silencio puede corromper las tablas posteriores.
- En el código concurrente, donde continuar después de detectar una inconsistencia puede causar daños muy difíciles de reproducir.

## Cuándo no usarlo

- En los resultados de negocio esperados, como una tarjeta rechazada, un artículo agotado o un inicio de sesión fallido. Modélalos como resultados, no como caídas.
- Con la entrada de personas usuarias no fiables, donde deberías validar y responder de forma útil en lugar de lanzar un error no gestionado. (Validar pronto sigue siendo fallar rápido para la solicitud; solo que termina en un 400, no en una caída.)
- En los ciclos de control críticos para la seguridad física, donde detenerse es más peligroso que continuar en un modo degradado; usa [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/) y [Degradación elegante](../degradación-elegante/).
- En las funcionalidades opcionales cuyo fallo no debería tumbar el camino principal, como las recomendaciones en una página de pago. Contenlas con una [Alternativa de respaldo](../alternativa-de-respaldo/).
- Al interoperar con muchas implementaciones externas que no puedes corregir, donde el [Principio de robustez](../principio-de-robustez/) y un [Lector tolerante](../lector-tolerante/) pueden servir mejor para los campos no críticos.

## Cómo aplicar el principio

1. **Valida la configuración al arrancar** y niégate a arrancar si está mal. Haz que tu verificación de disponibilidad dependa de ello.
2. **Protege los puntos de entrada públicos** con verificaciones claras de los argumentos, usando [Introducir aserción](../introducir-aserción/) para las suposiciones que hoy son implícitas.
3. **Analiza hacia tipos precisos** en la frontera ([Analiza, no valides](../analiza-no-valides/)) para que los datos inválidos no puedan existir más allá de ella.
4. **Nunca te tragues las excepciones.** Un bloque `catch` vacío es [Ocultamiento de errores](../ocultamiento-de-errores/), lo opuesto directo de este principio.
5. **Escribe mensajes accionables**: el valor, la expectativa y suficiente contexto para ubicar el origen.
6. **Instala un manejador de nivel superior** por solicitud, trabajo o mensaje que registre, informe al rastreo de excepciones y devuelva un error limpio.
7. **Prueba los caminos de fallo.** Una verificación que nunca se dispara en las pruebas es una verificación que no sabes si funciona.

## Mal uso y límites

El mal uso más común es tumbar un proceso completo por una sola solicitud mala. Fallar rápido debería detener la unidad de trabajo que se topó con el defecto, no cada unidad de trabajo en curso. Por eso importa el manejador de nivel superior.

El segundo es tratar los errores de las personas usuarias como defectos. Lanzar una excepción no gestionada porque alguien escribió letras en un campo de teléfono es fallar rápido en el lugar equivocado. Valida, explica y deja que lo intenten de nuevo.

El tercero es el ruido de las aserciones. Verificar cada condición trivial satura el código y esconde las verificaciones importantes. Haz aserciones sobre lo que sería difícil de diagnosticar después, no sobre lo que el sistema de tipos ya garantiza.

Por último, en producción a veces quieres fallar rápido y seguir adelante: notificar la anomalía en voz alta, poner en cuarentena el elemento afectado y continuar con el resto. Eso sigue siendo el principio, siempre que el fallo sea visible y nada avance con estado corrupto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los defectos salen a la luz cerca de su causa, así que son baratos de corregir | Más fallos visibles, sobre todo al principio |
| Evita que los datos corruptos se propaguen | Un fallo con un alcance mal elegido puede tumbar más de lo debido |
| La mala configuración se detecta al desplegar, no por los clientes | Requiere una estrategia de gestión de nivel superior para proteger a las personas usuarias |
| Las aserciones documentan las suposiciones en el código | Demasiadas verificaciones saturan el código y ralentizan un poco las rutas críticas |
| Da confianza en que un sistema en ejecución está en un estado válido | Puede chocar con la interoperabilidad con pares externos descuidados |

La tensión central está entre la disponibilidad a corto plazo y la corrección a largo plazo. Seguir adelante después de un error mantiene las cosas funcionando hoy, y falla después de maneras más lentas y costosas de diagnosticar. Detenerse de inmediato cuesta un fallo visible ahora. Elige el alcance con cuidado: haz fallar la unidad de trabajo más pequeña que contiene el defecto, captúrala arriba y haz que el fallo sea imposible de ignorar.

## Patrones relacionados

- [Ocultamiento de errores](../ocultamiento-de-errores/): el antipatrón de tragarse los errores, que Falla rápido existe para evitar.
- [Diseño por contrato](../diseño-por-contrato/): las precondiciones y las invariantes son verificaciones de fallo rápido con una base formal.
- [Déjalo fallar](../déjalo-fallar/): una arquitectura que se apoya en fallar rápido dentro de cada proceso y añade reinicios supervisados.
- [Principio de robustez](../principio-de-robustez/): el instinto opuesto, tolerar la entrada imperfecta; reconcilia los dos siendo tolerante solo donde no está en juego el significado.
- [Analiza, no valides](../analiza-no-valides/): convierte las verificaciones de frontera en tipos para que los datos inválidos no puedan avanzar.
- [Interruptor automático](../interruptor-automático/): un patrón de resiliencia que falla rápido frente a una dependencia que se sabe caída, un significado distinto de la misma frase.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): cuando algo sale mal, niega o detente en la dirección segura.
- [Introducir aserción](../introducir-aserción/): la refactorización que convierte una suposición implícita en una verificación explícita de fallo rápido.

## Referencias y lecturas adicionales

- Jim Shore, «Fail Fast», *IEEE Software*, septiembre/octubre de 2004. <https://martinfowler.com/ieeeSoftware/failFast.pdf>
- David Thomas y Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, edición del 20.º aniversario, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997.
- Jim Gray, «Why Do Computers Stop and What Can Be Done About It?», Tandem Technical Report 85.7, 1985.
- Joe Armstrong, «Making reliable distributed systems in the presence of software errors», tesis doctoral, Royal Institute of Technology, Estocolmo, 2003. <https://www.erlang.org/download/armstrong_thesis_2003.pdf>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Oracle, documentación de Java SE, «ConcurrentModificationException». <https://docs.oracle.com/javase/8/docs/api/java/util/ConcurrentModificationException.html>
- Wikipedia, «Fail-fast system». <https://en.wikipedia.org/wiki/Fail-fast_system>
