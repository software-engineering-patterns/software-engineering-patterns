---
title: Funtor aplicativo
slug: funtor-aplicativo
category: functional
kind: pattern
summary: Un funtor que además puede elevar valores simples y combinar varios valores envueltos independientes con una sola función, para que puedas validar muchos campos a la vez y recolectar todos los errores, o ejecutar efectos independientes lado a lado.
aliases:
  - Aplicativo
  - Idioma
  - Applicative Functor
  - Applicative
  - Idiom
tags:
  - functional-programming
  - type-classes
  - validation
  - composition
related:
  - funtor
  - mónada
  - monoide
  - tipo-resultado
  - tipo-opción
  - analiza-no-valides
  - programación-orientada-a-rieles
  - futuro-y-promesa
---
# Funtor aplicativo

## Resumen

Un funtor aplicativo es un [Funtor](../funtor/) con dos poderes extra: puede meter un valor simple en su contexto (`of`, también llamado `pure`), y puede aplicar una función a varios valores envueltos a la vez (`ap`, o sus formas más amigables `map2` y «combinar un registro»). Como los valores envueltos son independientes entre sí, un aplicativo puede verlos todos antes de decidir el resultado. Eso es lo que permite que un validador de formularios informe cada campo inválido en una sola pasada, y que `Promise.all` inicie todas las solicitudes al mismo tiempo.

## También conocido como

Aplicativo (applicative); idioma (idiom, el nombre que usaron Conor McBride y Ross Paterson en su artículo original). La operación central se llama `ap`, `<*>`, `zip`, `product`, `map2` o `liftA2` según la biblioteca.

## Intención

Combinar cualquier número de cómputos independientes que viven cada uno en un contexto (puede fallar, puede estar ausente, se ejecuta de forma asíncrona, necesita configuración) usando una función ordinaria, sin que los cómputos tengan que saber unos de otros y sin forzarlos a una secuencia.

## Problema

Piensa en el extremo de registro de un producto de software de empresa a empresa. Un cliente nuevo envía un formulario con un correo electrónico, un nombre de empresa, un identificador fiscal y un número de licencias. Cada campo tiene sus propias reglas de análisis. La primera implementación los valida uno tras otro y retorna en el primer problema:

```typescript
function parseSignup(form: Record<string, string>) {
  const email = parseEmail(form.email);
  if (!email.ok) return email;
  const company = parseCompanyName(form.companyName);
  if (!company.ok) return company;
  const seats = parseSeats(form.seats);
  if (!seats.ok) return seats;
  // ...
}
```

El cliente escribe un correo inválido y un número de licencias de cero, envía, ve «Enter a valid email address», lo corrige, vuelve a enviar y solo entonces se entera del número de licencias. Le siguen tickets de soporte y registros abandonados. La cadena de retornos tempranos está secuenciando pasos que no dependen unos de otros: revisar el número de licencias no necesita el correo. Aun así, una cadena del [Tipo resultado](../tipo-resultado/) que hace cortocircuito, o una [Mónada](../mónada/) en general, debe detenerse en el primer fallo, porque el siguiente paso podría necesitar el valor anterior.

El mismo error aparece con el código asíncrono. Una página de pago espera el carrito, luego el perfil del cliente, luego las opciones de envío, uno tras otro, aunque ninguna de esas solicitudes necesita las respuestas de las otras. La latencia se acumula sin razón.

## Contexto y fuerzas

- **Muchas entradas, una salida.** Un registro, un pedido o un objeto de configuración se construye a partir de varias partes, cada una producida en un contexto.
- **Las partes son independientes.** Ninguna parte necesita el valor de otra para calcularse.
- **Las personas usuarias quieren toda la retroalimentación de una vez.** Reportar un error por cada viaje de ida y vuelta es lento y frustrante.
- **Los efectos independientes pueden traslaparse.** Las solicitudes independientes pueden ejecutarse de forma concurrente; las validaciones independientes pueden ejecutarse todas.
- **El cortocircuito a veces sigue siendo lo correcto.** Cuando el segundo paso necesita el valor del primero, debes secuenciar, y ese es el trabajo de una mónada.
- **Los errores deben poder combinarse.** Para recolectar varios fallos, necesitas una forma de fusionarlas, normalmente concatenando listas, que es un [Monoide](../monoide/) (estrictamente, un semigrupo).

## Solución

Extiende un funtor con dos operaciones:

- `of<A>(a: A): F<A>` mete un valor simple en el contexto sin ningún efecto: una validación exitosa, una promesa resuelta, un opcional presente.
- `ap<A, B>(ff: F<(a: A) => B>, fa: F<A>): F<B>` aplica una función envuelta a un valor envuelto. Lo crucial es que ambos argumentos ya están calculados antes de que se ejecute `ap`, así que `ap` puede inspeccionar ambos. Un `ap` de validación que ve dos fallos puede conservar ambas.

A partir de estas derivas las formas ergonómicas. `map2(fa, fb, f)` combina dos valores; un auxiliar para «combinar registros» (a menudo llamado `sequenceS`, `zipOrAccumulate` o `mapN`) convierte un objeto de campos envueltos en un objeto envuelto. `Promise.all` es este auxiliar para las promesas.

Las leyes (identidad, composición, homomorfismo, intercambio) se reducen a una promesa práctica: `of` no agrega efectos, y combinar es asociativo, así que la forma en que agrupas tus campos no cambia el resultado.

Los participantes son:

- **El tipo aplicativo** `F<A>`, por ejemplo `Validation<A>` o `Promise<A>`.
- **`of`**, que eleva un valor simple.
- **`ap`** o **`map2`**, que combina valores envueltos independientes.
- **La función combinadora**, a menudo un constructor simple, que construye el resultado a partir de las partes desenvueltas.
- **Un semigrupo de errores** (para la validación), que dice cómo se fusionan dos fallos.

La diferencia clave con una mónada es que la estructura del cómputo queda fija antes de que se conozca cualquier valor. Eso es una limitación (ningún paso puede depender de un resultado anterior) y también la fuente de cada ventaja: la acumulación de errores, el paralelismo y el análisis estático de lo que hará un cómputo.

## Estructura

```mermaid
flowchart LR
    E["parseEmail(raw)"] --> C{"combine"}
    N["parseCompanyName(raw)"] --> C
    T["parseTaxId(raw)"] --> C
    S["parseSeats(raw)"] --> C
    C -- "all valid" --> OK["Validation of Signup: valid"]
    C -- "any invalid" --> ERR["Validation of Signup: every error, merged"]
```

Cada analizador se ejecuta sobre su propia entrada y produce un resultado envuelto. Ninguna de las flechas conecta un analizador con otro. El paso de combinación recibe los cuatro resultados juntos; si todos tuvieron éxito, aplica el constructor a los cuatro valores, y si alguno falló, fusiona todas los fallos. Compara esto con una cadena monádica, que sería una sola línea de cajas donde cada caja espera a la anterior.

## Ejemplo

Un tipo `Validation` con un `ap` aplicativo que acumula errores:

```typescript
interface FieldError {
  field: string;
  message: string;
}

type Validation<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

const valid = <A>(value: A): Validation<A> => ({ ok: true, value });
const invalid = (field: string, message: string): Validation<never> => ({
  ok: false,
  errors: [{ field, message }],
});

const map = <A, B>(va: Validation<A>, f: (a: A) => B): Validation<B> =>
  va.ok ? valid(f(va.value)) : va;

// Both arguments are already evaluated, so ap can keep both sets of errors.
const ap = <A, B>(vf: Validation<(a: A) => B>, va: Validation<A>): Validation<B> => {
  if (vf.ok && va.ok) return valid(vf.value(va.value));
  return { ok: false, errors: [...(vf.ok ? [] : vf.errors), ...(va.ok ? [] : va.errors)] };
};
```

`ap` es la primitiva, pero el código de aplicación rara vez lo llama directamente. Un combinador de registros construido sobre la misma idea es mucho más amigable:

```typescript
type Validated<R> = { [K in keyof R]: Validation<R[K]> };

function combine<R extends object>(fields: Validated<R>): Validation<R> {
  const errors: FieldError[] = [];
  const out: Partial<R> = {};
  for (const key of Object.keys(fields) as (keyof R)[]) {
    const field = fields[key];
    if (field.ok) out[key] = field.value;
    else errors.push(...field.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : valid(out as R);
}
```

Ahora los analizadores de campos. Cada uno es pequeño, independiente y se puede probar solo, en el espíritu de [Analiza, no valides](../analiza-no-valides/):

```typescript
interface Signup {
  email: string;
  companyName: string;
  taxId: string;
  seats: number;
}

const parseEmail = (raw: string): Validation<string> => {
  const email = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? valid(email) : invalid("email", "Enter a valid email address");
};

const parseCompanyName = (raw: string): Validation<string> => {
  const name = raw.trim();
  return name.length >= 2 && name.length <= 120 ? valid(name) : invalid("companyName", "Company name must be 2 to 120 characters");
};

const parseTaxId = (raw: string): Validation<string> => {
  const id = raw.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,15}$/.test(id) ? valid(id) : invalid("taxId", "Tax ID must be 8 to 15 letters or digits");
};

const parseSeats = (raw: string): Validation<number> => {
  const seats = Number(raw);
  return Number.isInteger(seats) && seats >= 1 && seats <= 500
    ? valid(seats)
    : invalid("seats", "Seats must be a whole number from 1 to 500");
};

function parseSignup(form: Record<string, string | undefined>): Validation<Signup> {
  return combine<Signup>({
    email: parseEmail(form.email ?? ""),
    companyName: parseCompanyName(form.companyName ?? ""),
    taxId: parseTaxId(form.taxId ?? ""),
    seats: parseSeats(form.seats ?? ""),
  });
}

const result = parseSignup({ email: "ana@", companyName: "Northwind Traders", taxId: "DE 123456789", seats: "0" });
// { ok: false, errors: [
//   { field: "email", message: "Enter a valid email address" },
//   { field: "seats", message: "Seats must be a whole number from 1 to 500" } ] }
```

El cliente ve ambos problemas a la vez. Como contraste, aquí está la misma combinación con `ap` y un constructor currificado, que es como queda el patrón en los lenguajes con un operador `<*>`:

```typescript
const makeSignup = (email: string) => (companyName: string) => (taxId: string) => (seats: number): Signup =>
  ({ email, companyName, taxId, seats });

const viaAp = ap(ap(ap(map(parseEmail("ana@northwind.example"), makeSignup), parseCompanyName("Northwind")), parseTaxId("DE123456789")), parseSeats("25"));
```

Las promesas tienen la misma forma. `Promise.all` es el combinador de registros para los valores asíncronos: cada solicitud inicia de inmediato, y el constructor se ejecuta una vez que todas llegaron.

```typescript
interface CheckoutPage {
  cart: { lines: number };
  profile: { name: string };
  shippingOptions: string[];
}

declare function fetchCart(id: string): Promise<CheckoutPage["cart"]>;
declare function fetchProfile(id: string): Promise<CheckoutPage["profile"]>;
declare function fetchShippingOptions(country: string): Promise<string[]>;

async function loadCheckout(cartId: string, customerId: string, country: string): Promise<CheckoutPage> {
  const [cart, profile, shippingOptions] = await Promise.all([
    fetchCart(cartId),
    fetchProfile(customerId),
    fetchShippingOptions(country),
  ]);
  return { cart, profile, shippingOptions };
}
```

## Cuándo usarlo

- Validas varios campos o documentos independientes y quieres informar de todos los errores a la vez (formularios, importaciones de CSV, archivos de configuración, cuerpos de solicitudes de API).
- Necesitas varios valores asíncronos independientes y quieres obtenerlos de forma concurrente en lugar de uno tras otro.
- Quieres construir un valor a partir de partes que pueden estar ausentes cada una, y el resultado debería estar presente solo cuando todas lo estén.
- Quieres un cómputo cuya forma se conozca de antemano para que una biblioteca pueda analizarlo, agruparlo en lotes o imprimir ayuda para él, como hacen los analizadores de línea de comandos y los cargadores de datos.
- Ya tienes un [Funtor](../funtor/) y necesitas combinar dos o más de sus valores, no solo transformar uno.

## Cuándo no usarlo

- Un paso posterior necesita el valor de un paso anterior: buscar al cliente, luego usar la región del cliente para elegir una regla fiscal. Eso es secuenciar; usa la [Mónada](../mónada/) (`flatMap`) o la [Programación orientada a rieles](../programación-orientada-a-rieles/).
- Fallar rápido es el comportamiento deseado, por ejemplo, cuando el primer error hace que las revisiones restantes sean caras o no tengan sentido (un token de autenticación faltante significa que no tiene caso validar el contenido).
- Las llamadas asíncronas «independientes» comparten un límite de tasa o un pool de conexiones que no puede atenderlas todas a la vez. `Promise.all` las disparará juntas; puede que necesites un límite de concurrencia en su lugar.
- Solo hay un valor envuelto. Un `map` simple del [Funtor](../funtor/) basta.
- El tipo de error no puede fusionarse de forma significativa. La acumulación necesita una forma sensata de combinar dos fallos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Recolecta todos los errores en una sola pasada en lugar de detenerse en el primero | No puede expresar pasos que dependen de resultados anteriores |
| Los efectos independientes pueden ejecutarse de forma concurrente | El estilo `ap` currificado es poco familiar y difícil de leer en TypeScript |
| La forma del cómputo es estática, así que las herramientas pueden inspeccionarlo, agruparlo en lotes o documentarlo | Requiere una forma de combinar errores, lo que agrega trabajo de diseño |
| Los analizadores se mantienen pequeños, independientes y reutilizables | Mezclar código que acumula y código que hace cortocircuito requiere cuidado en las fronteras |
| Los constructores simples combinan las partes envueltas sin código de pegamento nuevo | Los tipos de validación normalmente carecen de un `flatMap` que cumpla las leyes y concuerde con su `ap` |

La tensión central es poder contra conocimiento. Una mónada puede hacer más, porque cada paso puede decidir qué pasa después. Un aplicativo puede hacer menos, y es precisamente por eso que puede prometer más: cada parte se ejecuta, cada error es visible, cada solicitud independiente puede traslaparse. Una buena regla es usar la abstracción menos poderosa que funcione. Recurre al aplicativo cuando las partes sean independientes, y cambia a la mónada justo en el punto donde una parte empieza a depender de otra.

## Notas de implementación

- **La validación es aplicativa, no monádica.** Un tipo que acumula errores en `ap` no puede tener un `flatMap` que concuerde con él, porque `flatMap` debe detenerse cuando no tiene un valor que pasar. Las bibliotecas resuelven esto manteniendo `Validation` y `Result` como tipos separados, u ofreciendo un combinador acumulador separado sobre `Result`.
- **Usa una lista de errores no vacía.** Tipar los fallos como un array no vacío hace irrepresentable «inválido con cero errores». Cats llama a esto `ValidatedNel`.
- **Mezcla los estilos a propósito.** Analiza cada campo de forma aplicativa, luego ejecuta las reglas entre campos (la confirmación de contraseña coincide, la fecha de fin es posterior a la de inicio) de forma monádica sobre el valor combinado.
- **`Promise.all` falla rápido en el primer rechazo.** Es aplicativo para las promesas, pero no acumula errores; usa `Promise.allSettled` y pliega los resultados si necesitas cada fallo.
- **Cada mónada te da un aplicativo gratis**, pero ese `ap` derivado secuencia los efectos y se detiene en el primer fallo. La acumulación de errores y el paralelismo vienen de un `ap` deliberadamente distinto.
- **Prueba la independencia.** Una prueba útil le da a cada campo un valor inválido y afirma que la lista de errores tiene una entrada por campo.

## Usos conocidos

- La clase de tipos `Applicative` de Haskell en `base`, más la extensión del lenguaje `ApplicativeDo`, que permite que la notación do se compile a operaciones aplicativas cuando los pasos son independientes.
- optparse-applicative, un analizador de línea de comandos de Haskell cuya estructura aplicativa le permite generar el texto de ayuda antes de analizar nada.
- `Validated` y `ValidatedNel` de Cats en Scala, y `zipOrAccumulate` de Arrow en Kotlin, para la validación que acumula errores.
- `sequenceS` y `sequenceT` de fp-ts con una instancia de validación acumuladora.
- La biblioteca Haxl de Facebook, que usa la estructura aplicativa de las obtenciones de datos para agruparlas en lotes y paralelizarlas.
- `Promise.all` de JavaScript.

## Patrones relacionados

- [Funtor](../funtor/): la base; un aplicativo es un funtor que además puede combinar varios valores.
- [Mónada](../mónada/): un secuenciamiento más poderoso donde cada paso puede depender del último, a costa del cortocircuito y la ejecución en serie.
- [Monoide](../monoide/): el álgebra que se usa para fusionar errores cuando la validación los acumula.
- [Tipo resultado](../tipo-resultado/): el primo monádico y con cortocircuito de la validación.
- [Tipo opción](../tipo-opción/): combinar varios opcionales de forma aplicativa produce un valor solo cuando todos están presentes.
- [Analiza, no valides](../analiza-no-valides/): la postura de diseño que convierte cada analizador de campo en una unidad independiente y con tipos.
- [Programación orientada a rieles](../programación-orientada-a-rieles/): el estilo secuencial que falla rápido y complementa la validación aplicativa.
- [Futuro y promesa](../futuro-y-promesa/): `Promise.all` es el combinador aplicativo para los futuros.

## Referencias y lecturas adicionales

- Conor McBride y Ross Paterson, «Applicative programming with effects», *Journal of Functional Programming*, 18(1), Cambridge University Press, 2008. El artículo que introdujo la abstracción.
- Brent Yorgey, «The Typeclassopedia», *The Monad.Reader*, número 13, 2009. <https://wiki.haskell.org/Typeclassopedia>
- Simon Marlow, Louis Brandy, Jonathan Coens y Jon Purdy, «There is no fork: an abstraction for efficient, concurrent, and concise data access», *Proceedings of ICFP 2014*, ACM, 2014. El artículo de Haxl.
- Andrey Mokhov, Neil Mitchell y Simon Peyton Jones, «Build systems à la carte», *Proceedings of the ACM on Programming Languages*, 2(ICFP), 2018. Contrasta las dependencias aplicativas (estáticas) y monádicas (dinámicas).
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Documentación de la biblioteca `base` de Haskell, «Control.Applicative». <https://hackage.haskell.org/package/base/docs/Control-Applicative.html>
- Documentación de Typelevel Cats, «Validated». <https://typelevel.org/cats/datatypes/validated.html>
- MDN Web Docs, «Promise.all()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all>
- Wikipedia, «Applicative functor». <https://en.wikipedia.org/wiki/Applicative_functor>
