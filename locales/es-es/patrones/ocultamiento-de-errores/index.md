---
title: Ocultamiento de errores
slug: ocultamiento-de-errores
category: anti-patterns
kind: anti-pattern
summary: El código captura un error y después lo descarta, lo enmascara con un valor predeterminado o lo reemplaza con uno más vago, así que los fallos pasan desapercibidos hasta que salen a la superficie en algún lugar lejano.
aliases:
  - Tragarse los errores
  - Tragarse las excepciones
  - Fallo silencioso
  - Gestión de excepciones Pokémon
  - Error Hiding
  - Error swallowing
  - Exception swallowing
  - Silent failure
  - Pokemon exception handling
tags:
  - error-handling
  - exceptions
  - observability
  - reliability
  - debugging
related:
  - falla-rápido
  - déjalo-fallar
  - excepciones-como-control-de-flujo
  - tipo-resultado
  - seguimiento-de-excepciones
  - registro-estructurado
  - objeto-nulo
  - infierno-de-callbacks
---
# Ocultamiento de errores

## Resumen

El ocultamiento de errores consiste en capturar un fallo y después hacerlo desaparecer: un bloque `catch` vacío, un `catch` que devuelve `null` o un valor predeterminado, una línea de log que nadie lee seguida de seguir como si nada, o un relanzamiento que descarta la causa original. El código parece robusto porque nunca se cae, pero el fallo no se ha ido. Aparece después como datos que faltan, totales equivocados o una queja de un cliente, lejos de la línea que lo causó y sin evidencia que lo explique.

## También conocido como

Tragarse los errores o tragarse las excepciones, los nombres más comunes en la revisión de código. Fallo silencioso, que describe el efecto. La «gestión de excepciones Pokémon» («gotta catch 'em all», hazte con todos) es el nombre del folclore para capturar todos los tipos de excepción de forma indiscriminada, una de las formas más comunes. Wikipedia documenta el antipatrón bajo [error hiding](https://en.wikipedia.org/wiki/Error_hiding).

## Síntomas

- **Bloques catch vacíos.** `catch {}`, `catch (e) { /* ignore */ }` o `.catch(() => {})` en una promesa.
- **Gestores que capturan todo en lo profundo del código.** Un `try` alrededor de todo el cuerpo de una función que captura cada tipo de error y continúa, en lugar de capturar un fallo específico y esperado.
- **Valores predeterminados devueltos ante un fallo.** `return []`, `return 0` o `return null` desde un `catch`, así que los llamadores no pueden distinguir «no hay datos» de «la base de datos está caída».
- **Registrar y continuar.** `console.error(e)` acompañado de la misma ruta de código que el éxito, a menudo en un nivel de log que se filtra en producción.
- **Causas perdidas.** `throw new Error("Something went wrong")` dentro de un `catch` que ignora el error original, así que la traza de pila y el mensaje desaparecen.
- **Bugs que no se pueden reproducir.** Los informes dicen «a veces el total de la factura es cero», y nada en los logs ni en el rastreador de errores lo explica.
- **Paneles que siempre están en verde.** Las tasas de error se mantienen planas mientras los clientes se quejan, porque los errores nunca llegan al punto donde se cuentan.

## Causas

- **Hacer que el compilador o el linter dejen de quejarse.** Las excepciones verificadas de Java, o una regla contra los rechazos de promesas sin gestionar, empujan a la gente a añadir el gestor más pequeño que silencie la advertencia.
- **Miedo a caerse.** «La página nunca debe romperse» se convierte en «la página nunca debe mostrar un error», que es un requisito distinto y peligroso.
- **No saber qué hacer con el error.** Una función de bajo nivel no puede decidir si un fallo es fatal, así que decide por omisión que no lo es.
- **Código temporal que se quedó.** Un `catch {}` añadido durante la depuración o para una demo, con un TODO que sobrevivió a su autor.
- **Confundir los fallos esperados con los inesperados.** «Cliente no encontrado» es un resultado esperado y merece un valor de retorno; «conexión rechazada» es un fallo y merece propagarse. Tratar ambos igual esconde la segunda.
- **Valores predeterminados optimistas.** Devolver una lista vacía parece inofensivo en el momento, sin pensar en quién va a actuar en función de esa lista vacía.

## Consecuencias

- **Datos corrompidos.** Una escritura fallida que se traga deja el sistema en un estado que nadie quería, y los pasos posteriores se construyen sobre él.
- **Decisiones equivocadas aguas abajo.** Un servicio de precios que devuelve 0 ante un error no se cae; vende todo gratis.
- **Depuración larga y cara.** El síntoma aparece lejos de la causa en el tiempo y en el lugar. Sin el error original, los ingenieros reconstruyen los eventos a base de suposiciones.
- **Observabilidad perdida.** El seguimiento de errores, las alertas y los presupuestos de error dependen de que los errores sean visibles. Los errores ocultos hacen que un sistema que falla parezca sano.
- **Exposición de seguridad.** Los fallos de autorización o de validación que se tragan pueden dejar pasar solicitudes que se debieron rechazar.
- **Erosión de la confianza en el código.** Una vez que un equipo encuentra un catch silencioso, cada bug sin explicación pasa a ser «quizá otro», y la confianza en el sistema cae.

## Ejemplo

Un trabajo de facturación de suscripciones les cobra a los clientes al inicio de cada periodo. Cada ayudante «gestiona» sus errores para que el lote nunca se detenga.

```typescript
interface Subscription { id: string; customerId: string; planId: string; periodStart: Date }
interface Plan { id: string; monthlyPriceCents: number }

declare const db: {
  activeSubscriptions(): Promise<Subscription[]>;
  plan(id: string): Promise<Plan>;
  recordInvoice(subscriptionId: string, amountCents: number, chargeId: string | null): Promise<void>;
};
declare const payments: { charge(customerId: string, cents: number): Promise<{ id: string }> };
declare const tax: { rateFor(customerId: string): Promise<number> };

async function priceFor(sub: Subscription): Promise<number> {
  try {
    const plan = await db.plan(sub.planId);
    const rate = await tax.rateFor(sub.customerId);
    return Math.round(plan.monthlyPriceCents * (1 + rate));
  } catch {
    return 0; // "safe" default
  }
}

async function chargeCustomer(customerId: string, cents: number): Promise<string | null> {
  try {
    return (await payments.charge(customerId, cents)).id;
  } catch (e) {
    console.log("charge problem", e);
    return null;
  }
}

export async function runBilling(): Promise<void> {
  const subs = await db.activeSubscriptions();
  for (const sub of subs) {
    try {
      const amount = await priceFor(sub);
      const chargeId = await chargeCustomer(sub.customerId, amount);
      await db.recordInvoice(sub.id, amount, chargeId);
    } catch {
      // keep the batch going
    }
  }
}
```

Sigue una mala noche a través de este código. El servicio de impuestos excede su tiempo de espera durante veinte minutos. `priceFor` devuelve 0 para cada suscripción en esa ventana, `chargeCustomer` cobra felizmente 0 céntimos (o la pasarela lo rechaza y el código registra `null`), y `recordInvoice` escribe una factura pagada por nada. El trabajo termina con éxito. La monitorización no muestra errores. Finanzas descubre el hueco a fin de mes, y nadie puede saber qué clientes se vieron afectados sin volver a reproducir los logs, que solo contienen «charge problem» en el nivel de depuración.

## Solución refactorizada

El principio es simple: gestiona un error solo donde puedas hacer algo significativo al respecto, y deja que todo lo demás viaje hacia arriba, con su contexto intacto, hasta un lugar que sí pueda. En la práctica eso significa unos cuantos hábitos concretos.

**Separa los resultados esperados de los fallos.** Modela los resultados esperados (tarjeta rechazada, el cliente no tiene plan) como valores, usando un [Tipo resultado](../tipo-resultado/) o una unión discriminada. Deja que los fallos inesperados (tiempos de espera excedidos, bugs) se propaguen como excepciones.

**Captura de forma estrecha.** Captura el error específico que esperas y sabes gestionar, y vuelve a lanzar todo lo demás.

**Conserva la causa.** Cuando envuelvas un error para añadir contexto, pasa el original con la opción `cause` de ES2022.

**Decide la política ante fallos en la frontera.** El bucle del lote es el único lugar que sabe si una suscripción fallida debería detener la ejecución. Registra cada fallo de forma que alguien lo vea, e informa de un fallo general si ocurrió alguno.

```typescript
// Thrown by our payment gateway adapter when the processor declines the card.
export class CardDeclinedError extends Error {
  constructor(readonly customerId: string, readonly reason: string) {
    super(`card declined for ${customerId}: ${reason}`);
    this.name = "CardDeclinedError";
  }
}

type ChargeOutcome =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: string };

async function priceFor(sub: Subscription): Promise<number> {
  // No catch: if pricing fails, the amount is unknown, and guessing is worse than stopping.
  const [plan, rate] = await Promise.all([db.plan(sub.planId), tax.rateFor(sub.customerId)]);
  return Math.round(plan.monthlyPriceCents * (1 + rate));
}

async function chargeCustomer(customerId: string, cents: number): Promise<ChargeOutcome> {
  try {
    const { id } = await payments.charge(customerId, cents);
    return { kind: "charged", chargeId: id };
  } catch (err) {
    if (err instanceof CardDeclinedError) return { kind: "declined", reason: err.reason };
    throw new Error(`payment gateway failed for customer ${customerId}`, { cause: err });
  }
}

interface BillingReport { charged: number; declined: string[]; failed: { subscriptionId: string; error: unknown }[] }

export async function runBilling(log: (event: string, data: object) => void): Promise<BillingReport> {
  const report: BillingReport = { charged: 0, declined: [], failed: [] };
  for (const sub of await db.activeSubscriptions()) {
    try {
      const amount = await priceFor(sub);
      const outcome = await chargeCustomer(sub.customerId, amount);
      if (outcome.kind === "declined") {
        report.declined.push(sub.id); // expected: dunning emails handle it
        continue;
      }
      await db.recordInvoice(sub.id, amount, outcome.chargeId);
      report.charged++;
    } catch (error) {
      // Unexpected fault: record it loudly, keep billing others, fail the run at the end.
      report.failed.push({ subscriptionId: sub.id, error });
      log("billing.subscription_failed", { subscriptionId: sub.id, error: String(error), cause: String((error as Error).cause) });
    }
  }
  return report;
}

// Usage in the scheduled job entry point
const report = await runBilling((event, data) => console.error(JSON.stringify({ event, ...data })));
if (report.failed.length > 0) {
  throw new Error(`billing run finished with ${report.failed.length} failures`); // pages someone
}
```

Ahora una caída del servicio de impuestos produce un conjunto de suscripciones fallidas claramente identificadas, cero facturas equivocadas, un error en el rastreador y un trabajo fallido que alguien va a revisar esa misma mañana. Las tarjetas rechazadas, que son un resultado normal del negocio, fluyen como datos y no despiertan a nadie.

Algunos hábitos relacionados ayudan:

- **Envía los errores a un servicio de [Seguimiento de excepciones](../seguimiento-de-excepciones/)** y regístralos con [Registro estructurado](../registro-estructurado/), para que se puedan buscar y contar.
- **Instala gestores de último recurso** (`process.on("unhandledRejection")` en Node.js, un error boundary global en una UI) que informen y después terminen el proceso o muestren un error, en lugar de ignorar.
- **Usa linters contra los catch vacíos.** La regla `no-empty` de ESLint y `no-floating-promises` de typescript-eslint marcan las formas más comunes.
- **Haz ruidoso el caso excepcional en las pruebas.** Para cada dependencia, escribe una prueba que la haga fallar y verifique que el fallo es visible para el llamador.

Cuando la reacción correcta ante un fallo inesperado es detenerse, detente: [Falla rápido](../falla-rápido/) en el punto de detección, y en los sistemas con supervisores, [Déjalo fallar](../déjalo-fallar/) y reinicia desde un estado bueno conocido.

## Cuándo usarlo

Ignorar o reemplazar un error es una elección razonable y deliberada en unos cuantos casos acotados, siempre que la decisión sea explícita, local y comentada:

- **Efectos secundarios de mejor esfuerzo.** No lograr registrar un evento de analítica o calentar una caché no debería hacer fallar un checkout. Captúralo, cuéntalo en una métrica y sigue adelante.
- **Una alternativa documentada con un significado real.** Mostrar recomendaciones en caché cuando el servicio de recomendaciones está caído es una decisión de producto, no un error oculto, y es el trabajo de un [Objeto nulo](../objeto-nulo/) o de una alternativa en un [Interruptor automático](../interruptor-automático/).
- **Limpieza durante la gestión de errores.** Cuando cerrar un archivo o liberar un cerrojo falla mientras ya estás propagando otro error, registrar el fallo secundario y conservar la principal es lo correcto.
- **Condiciones esperadas e inofensivas.** Borrar un archivo temporal que ya no existe, donde «no encontrado» es el estado final deseado.

En todos estos casos, captura el error específico, no todo, y deja un rastro.

## Cuándo no usarlo

- **Cuando el valor que devuelves ante un error se va a usar en una decisión o un cálculo.** Un precio de cero o una lista de permisos vacía es peor que una caída.
- **Cuando la operación escribe datos.** Los fallos de escritura que se tragan llevan a una corrupción silenciosa.
- **Cuando capturas todos los tipos de error.** Un catch amplio esconde bugs como los errores de tipo y las desreferencias de nulos que nadie anticipó.
- **Cuando el código está lejos de cualquiera que pueda actuar.** Los ayudantes de bajo nivel deberían dejar que los fallos se propaguen hasta una frontera que conozca la política.
- **Cuando hay verificaciones de seguridad de por medio.** Los fallos de autenticación, de autorización y de validación nunca deben tener «permitir» como valor predeterminado.
- **Cuando la única gestión es registrar en un nivel que producción filtra.** Eso es esconder con pasos extra.

## Patrones relacionados

- [Falla rápido](../falla-rápido/): la postura opuesta, detenerse a la primera señal de un fallo inesperado.
- [Déjalo fallar](../déjalo-fallar/): el enfoque de Erlang, donde los procesos fallan de forma ruidosa y los supervisores los recuperan.
- [Excepciones como control de flujo](../excepciones-como-control-de-flujo/): otro mal uso de las excepciones; aquel las usa para los resultados normales, el ocultamiento de errores descarta fallos reales. A menudo aparecen juntos.
- [Tipo resultado](../tipo-resultado/): una forma de modelar los fallos esperados como valores para que se gestionen de forma explícita.
- [Seguimiento de excepciones](../seguimiento-de-excepciones/) y [Registro estructurado](../registro-estructurado/): la observabilidad que hace visibles los errores en lugar de esconderlos.
- [Objeto nulo](../objeto-nulo/): un valor predeterminado legítimo y explícito, que es distinto de un `null` devuelto para esconder un fallo.
- [Infierno de callbacks](../infierno-de-callbacks/): los callbacks profundamente anidados hacen fácil descartar un argumento de error sin darse cuenta.

## Referencias y lecturas adicionales

- Wikipedia, «Error hiding». <https://en.wikipedia.org/wiki/Error_hiding>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Don't ignore exceptions» aborda directamente los bloques catch vacíos.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, edición del 20.º aniversario, Addison-Wesley, 2019. El tema «Dead programs tell no lies» defiende caerse pronto en lugar de seguir en un estado desconocido.
- Jim Shore, «Fail Fast», *IEEE Software*, vol. 21, núm. 5, 2004.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo de gestión de errores, escrito por Michael Feathers, cubre cómo dar contexto con las excepciones.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Los patrones de estabilidad y el coste operativo de los fallos que nadie puede ver.
- Microsoft Learn, «Best practices for exceptions». <https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions>
- Wikipedia, «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
