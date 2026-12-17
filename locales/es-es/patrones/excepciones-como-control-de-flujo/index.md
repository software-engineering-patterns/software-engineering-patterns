---
title: Excepciones como control de flujo
slug: excepciones-como-control-de-flujo
category: anti-patterns
kind: anti-pattern
summary: El código lanza y captura excepciones para dirigir resultados ordinarios y esperados como «no encontrado», «entrada inválida» o «bucle terminado», usándolas como un goto caro e invisible.
aliases:
  - Excepciones para el control de flujo
  - Usar excepciones como goto
  - Excepciones esperadas
  - Exceptions as Control Flow
  - Exceptions for flow control
  - Using exceptions as goto
  - Expected exceptions
tags:
  - error-handling
  - exceptions
  - control-flow
  - performance
  - readability
related:
  - ocultamiento-de-errores
  - tipo-resultado
  - tipo-opción
  - reemplazar-código-de-error-con-excepción
  - caso-especial
  - analiza-no-valides
  - falla-rápido
  - código-espagueti
---
# Excepciones como control de flujo

## Resumen

Usar excepciones como control de flujo significa usar `throw` y `catch` para gestionar situaciones que son una parte normal del trabajo del programa: una búsqueda que no encuentra nada, un campo de un formulario que no pasa la validación, un bucle que llegó a su fin. La excepción se convierte en un salto oculto desde donde se lanzó hasta donde alguien la capture. El código es más difícil de leer porque el camino feliz y las alternativas esperadas se reparten en bloques distantes, es más lento en las rutas calientes y entrena a todos a tratar las excepciones como ruido, lo que hace más fácil que se escapen los fallos reales.

## También conocido como

Excepciones para el control de flujo, la frase que usan la mayoría de las guías de estilo. «Usar excepciones como goto», por el argumento de Joel Spolsky de 2003 de que las excepciones se comportan como sentencias [goto](https://en.wikipedia.org/wiki/Goto) con puntos de salida invisibles. *Effective Java* de Joshua Bloch enuncia la regla en su forma positiva: usa las excepciones solo para las condiciones excepcionales.

## Síntomas

- **Bloques catch que contienen lógica de negocio.** El `catch` es donde vive el camino de «el cliente es nuevo» o el de «usa el plan predeterminado».
- **Excepciones a medida para resultados ordinarios.** `UserNotFoundException`, `InvalidCouponException` o `EndOfPageException`, que se lanzan y se capturan a unas cuantas líneas de distancia, a menudo en el mismo módulo.
- **Lanzar para salir de bucles o callbacks.** Un `throw` dentro de `forEach` o de una búsqueda recursiva, capturado justo fuera, porque el autor quería una salida temprana.
- **Intentar y después capturar en lugar de verificar y después actuar** en situaciones donde la verificación es barata y fiable, como probar si una clave existe en un mapa.
- **Validación que se detiene en el primer problema.** Un formulario muestra un error a la vez porque cada verificación lanza una excepción, así que la persona usuaria corrige un campo, envía y descubre el siguiente.
- **Perfiles dominados por la captura de trazas de pila.** En los bucles calientes, crear objetos de excepción (lo que registra la pila) aparece como un coste medible.
- **Depuradores que se detienen constantemente.** «Detenerse en todas las excepciones» es inutilizable porque el programa lanza miles de veces durante la operación normal.

## Causas

- **API que lanzan excepciones para resultados normales.** Si el único método de búsqueda lanza una excepción cuando falta el elemento, cada llamador tiene que capturarla, y el hábito se extiende.
- **Aprender de más el «no devuelvas códigos de error».** [Reemplazar código de error con excepción](../reemplazar-código-de-error-con-excepción/) es un buen consejo para los fallos reales. Aplicado a cada resultado que no es el feliz, convierte los resultados esperados en excepciones.
- **La conveniencia de la salida no local.** Un `throw` escapa de cualquier número de llamadas anidadas de una vez, lo que es tentador cuando quieres detener una recursión profunda o una validación de varios pasos.
- **Idiomas de un lenguaje llevados a otro.** Python fomenta «es más fácil pedir perdón que permiso» ([EAFP](https://docs.python.org/3/glossary.html#term-EAFP)), y ahí las excepciones son relativamente baratas. Llevado a otros lenguajes, el mismo estilo puede ser más lento y menos idiomático.
- **No hay una buena forma de expresar «uno de varios resultados».** Sin tipos unión ni un [Tipo resultado](../tipo-resultado/), lanzar una excepción parece la única forma de devolver algo distinto del valor de éxito.

## Consecuencias

- **Flujo de control oculto.** Quien lee no puede ver en la firma de una función qué resultados puede producir, ni a dónde va a caer el control cuando ocurran. El `throw` podría capturarse un marco más arriba o diez.
- **Lógica dispersa.** El camino esperado y sus alternativas viven en bloques distintos, a veces en archivos distintos, así que entender una funcionalidad significa leer ambos y saber cómo se conectan.
- **Coste de rendimiento en las rutas calientes.** La mayoría de los entornos de ejecución capturan una traza de pila cuando se crea una excepción, y lanzarla anula varias optimizaciones. En un bucle sobre millones de registros, esto es significativo. Las guías de diseño de .NET de Microsoft señalan exactamente esto, y recomiendan en su lugar los patrones Tester-Doer y Try-Parse.
- **Los fallos se esconden entre las excepciones esperadas.** Cuando un `catch (e)` está ahí para gestionar «no encontrado», también captura el `TypeError` de un bug, lo que convierte este antipatrón en [Ocultamiento de errores](../ocultamiento-de-errores/).
- **Peor experiencia de usuario.** La validación de un error a la vez obliga a hacer viajes de ida y vuelta repetidos.
- **Observabilidad ruidosa.** Los rastreadores de errores y los logs se llenan de «excepciones» que no son problemas, así que las alertas reales terminan ignoradas.

## Ejemplo

Un servicio de cupones aplica códigos de descuento en el checkout. El repositorio lanza una excepción cuando falta un cupón, y el validador lanza una por cada regla que verifica.

```typescript
class CouponNotFoundError extends Error {}
class CouponInvalidError extends Error {
  constructor(readonly reason: "expired" | "minimum-not-met" | "already-used") { super(reason); }
}

interface Coupon { code: string; percentOff: number; expiresAt: Date; minimumCents: number; singleUse: boolean }
interface Cart { customerId: string; subtotalCents: number }

declare const coupons: { findByCode(code: string): Promise<Coupon | undefined> };
declare const redemptions: { hasRedeemed(customerId: string, code: string): Promise<boolean> };

async function getCoupon(code: string): Promise<Coupon> {
  const coupon = await coupons.findByCode(code);
  if (!coupon) throw new CouponNotFoundError(code);
  return coupon;
}

async function validate(coupon: Coupon, cart: Cart, now: Date): Promise<void> {
  if (coupon.expiresAt < now) throw new CouponInvalidError("expired");
  if (cart.subtotalCents < coupon.minimumCents) throw new CouponInvalidError("minimum-not-met");
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    throw new CouponInvalidError("already-used");
  }
}

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  try {
    const coupon = await getCoupon(code.trim().toUpperCase());
    await validate(coupon, cart, new Date());
    const discount = Math.round((cart.subtotalCents * coupon.percentOff) / 100);
    return { totalCents: cart.subtotalCents - discount, message: `${coupon.percentOff}% off applied` };
  } catch (e) {
    if (e instanceof CouponNotFoundError) return { totalCents: cart.subtotalCents, message: "Unknown code" };
    if (e instanceof CouponInvalidError) return { totalCents: cart.subtotalCents, message: `Code not valid: ${e.reason}` };
    return { totalCents: cart.subtotalCents, message: "Could not apply code" }; // and a bug vanishes here
  }
}
```

Los cupones desconocidos e inválidos no son excepcionales: durante una campaña de marketing, una buena parte de los códigos enviados están mal escritos o vencidos. Aun así, los resultados son invisibles en las firmas de `getCoupon` y `validate`, que dicen devolver de forma normal. La alternativa final en el `catch` también absorbe una caída de la base de datos o un error tipográfico en la aritmética del descuento, y se lo comunica al cliente como «Could not apply code». Un desarrollador que lee `applyCoupon` tiene que saber qué ayudantes lanzan qué clases, y nada en el sistema de tipos se lo dice.

## Solución refactorizada

Haz que los resultados esperados sean parte del tipo de retorno y reserva las excepciones para los fallos que el llamador no puede gestionar razonablemente. En TypeScript, una [unión discriminada](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions) es la herramienta natural: el compilador obliga entonces a cada llamador a atender cada resultado.

```typescript
type CouponCheck =
  | { ok: true; coupon: Coupon }
  | { ok: false; reason: "unknown" | "expired" | "minimum-not-met" | "already-used" };

async function checkCoupon(rawCode: string, cart: Cart, now: Date): Promise<CouponCheck> {
  const coupon = await coupons.findByCode(rawCode.trim().toUpperCase());
  if (!coupon) return { ok: false, reason: "unknown" };
  if (coupon.expiresAt < now) return { ok: false, reason: "expired" };
  if (cart.subtotalCents < coupon.minimumCents) return { ok: false, reason: "minimum-not-met" };
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    return { ok: false, reason: "already-used" };
  }
  return { ok: true, coupon };
}

const messages: Record<Exclude<CouponCheck, { ok: true }>["reason"], string> = {
  unknown: "We don't recognize that code.",
  expired: "That code has expired.",
  "minimum-not-met": "Add a little more to your cart to use this code.",
  "already-used": "You've already used this code.",
};

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  // Database or network faults still throw and reach the request handler's error middleware.
  const check = await checkCoupon(code, cart, new Date());
  if (!check.ok) return { totalCents: cart.subtotalCents, message: messages[check.reason] };

  const discount = Math.round((cart.subtotalCents * check.coupon.percentOff) / 100);
  return { totalCents: cart.subtotalCents - discount, message: `${check.coupon.percentOff}% off applied` };
}

// Usage
const result = await applyCoupon("spring25", { customerId: "cus_481", subtotalCents: 8_400 });
console.log(result.message);
```

Las firmas de las funciones ahora cuentan toda la historia. Añadir una razón nueva, digamos «restringido por región», hace que el registro `messages` no compile hasta que alguien escriba el texto. Una caída de la base de datos ya no se traduce en «Could not apply code»; se propaga y se notifica como el fallo que es.

Otros reemplazos comunes:

- **Verifica antes de actuar cuando la verificación es fiable.** `map.has(key)`, `Number.isFinite(x)` o `array.length` en lugar de intentar y capturar. El catálogo de refactorizaciones de Fowler llama a esto [Replace Exception with Precheck](https://refactoring.com/catalog/replaceExceptionWithPrecheck.html).
- **Devuelve valores «quizá» para las búsquedas.** `T | undefined` o un [Tipo opción](../tipo-opción/) para «puede no existir», o un objeto de [Caso especial](../caso-especial/) cuando los llamadores quieren un valor predeterminado utilizable.
- **Reúne los errores de validación en lugar de lanzar el primero.** El artículo de Fowler sobre reemplazar el lanzamiento de excepciones con una notificación muestra cómo reunir todos los problemas y comunicarlos juntos. Mejor aún, [Analiza, no valides](../analiza-no-valides/): convierte la entrada no fiable en un valor tipado una sola vez, devolviendo el valor o una lista de problemas.
- **Usa las salidas propias del lenguaje.** `for...of` con `break` o `return`, `Array.prototype.some`, `find` o un `break` con etiqueta en lugar de lanzar una excepción para salir de `forEach`.

Ten cuidado de no irte al extremo opuesto. Los fallos reales (un invariante roto, una base de datos inalcanzable, un error de programación) todavía deberían lanzar excepciones. Devolver un objeto resultado para ellas solo recrea los códigos de error, y los llamadores los van a ignorar.

## Cuándo usarlo

Las excepciones para resultados no fatales son una elección razonable y deliberada en unos cuantos casos:

- **Cuando el idioma del lenguaje lo espera.** El protocolo de iteración de Python termina con `StopIteration`, y ahí el estilo EAFP es idiomático y barato. Sigue el lenguaje en el que estás escribiendo.
- **Cuando verificar primero introduce una condición de carrera.** Probar si un archivo existe y después abrirlo es un bug de tiempo de verificación a tiempo de uso; abrirlo y capturar «no encontrado» es lo correcto.
- **Cuando el resultado es raro y el llamador está lejos.** Abortar un analizador profundamente anidado o un cálculo largo en el primer error de sintaxis fatal con un solo throw, capturado en el nivel superior, puede ser más claro que pasar un resultado a través de cada marco.
- **En las fronteras con API que lanzan excepciones.** `JSON.parse` lanza una excepción con una entrada malformada; envolverlo una vez en una función que devuelve un resultado es el movimiento correcto, y el `try` dentro de esa envoltura está bien.
- **Cuando el framework usa las excepciones para el flujo por diseño.** Algunos frameworks web usan respuestas o redirecciones lanzadas para cortar la gestión de una solicitud. Trabaja con el framework, y mantén contenido el patrón.

## Cuándo no usarlo

- **Para resultados que ocurren de forma rutinaria**, como registros faltantes, entradas inválidas de las personas usuarias o pagos rechazados.
- **En bucles calientes o rutas de alto rendimiento**, donde los costes de crear y desenrollar las excepciones se acumulan.
- **Para salir antes de bucles, callbacks o recursiones** cuando el lenguaje ofrece `break`, `return` o métodos que cortocircuitan.
- **Cuando el lugar del catch es amplio.** Un catch que gestiona tu excepción esperada también va a capturar las inesperadas.
- **Cuando el resultado debería ser visible en el tipo.** Si los llamadores lo deben gestionar, ponlo en el tipo de retorno para que el compilador los obligue.
- **Para la validación en la que a las personas usuarias les conviene ver todos los problemas a la vez.**

## Patrones relacionados

- [Ocultamiento de errores](../ocultamiento-de-errores/): el acompañante frecuente. Los catch amplios escritos para gestionar excepciones esperadas también se tragan fallos reales.
- [Tipo resultado](../tipo-resultado/) y [Tipo opción](../tipo-opción/): tipos que hacen explícitos los resultados esperados en las firmas.
- [Reemplazar código de error con excepción](../reemplazar-código-de-error-con-excepción/): la refactorización en la dirección opuesta, correcta para los fallos reales y sobreutilizada cuando se aplica a los resultados normales.
- [Caso especial](../caso-especial/): un objeto polimórfico para «faltante» o «desconocido» que evita tanto los nulos como las excepciones.
- [Analiza, no valides](../analiza-no-valides/): una forma de gestionar la entrada inválida como datos en la frontera.
- [Falla rápido](../falla-rápido/): las excepciones son la herramienta correcta para esto, detenerse de inmediato ante fallos reales.
- [Código espagueti](../código-espagueti/): los saltos guiados por excepciones a través de marcos producen el mismo flujo enredado que el goto no estructurado.

## Referencias y lecturas adicionales

- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Use exceptions only for exceptional conditions» es el enunciado canónico de esta regla, ilustrado con un bucle sobre un array que termina capturando una excepción de fuera de límites.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Aconseja usar las excepciones para los problemas excepcionales.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Incluye Replace Exception with Precheck y Replace Error Code with Exception. <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler, «Replacing Throwing Exceptions with Notification in Validations», martinfowler.com, 2014. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Microsoft Learn, «Exceptions and Performance», .NET Framework Design Guidelines. Describe los patrones Tester-Doer y Try-Parse. <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/exceptions-and-performance>
- Joel Spolsky, «Exceptions», Joel on Software, 13 de octubre de 2003. <https://www.joelonsoftware.com/2003/10/13/13/>
- Documentación de Python, entrada del glosario «EAFP». <https://docs.python.org/3/glossary.html>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, «Exception handling». <https://en.wikipedia.org/wiki/Exception_handling>
