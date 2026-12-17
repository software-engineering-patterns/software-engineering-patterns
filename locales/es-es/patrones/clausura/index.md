---
title: Clausura
slug: clausura
category: functional
kind: pattern
summary: Una función empaquetada con las variables del alcance donde se creó, para que pueda seguir usándolas después de que ese alcance haya devuelto.
aliases:
  - Clausura léxica
  - Cierre
  - Closure
  - Lexical closure
  - Function closure
tags:
  - functional-programming
  - lexical-scope
  - encapsulation
  - state
related:
  - función-de-orden-superior
  - aplicación-parcial
  - currificación
  - módulo
  - datos-privados-de-clase
  - memoización
  - estado-mutable-compartido
  - inicialización-diferida
---
# Clausura

## Resumen

Una clausura es una función junto con las variables que capturó del alcance que la rodeaba en el momento en que se creó. La función puede leer y, si el lenguaje lo permite, actualizar esas variables mucho después de que la función externa haya devuelto. Las clausuras son la forma en que las funciones recuerdan su configuración, la forma en que los módulos de JavaScript mantenían privados los datos antes de que las clases tuvieran campos privados, y el mecanismo detrás de la currificación, la aplicación parcial y casi cada callback que escribes.

## También conocido como

Clausura léxica (lexical closure), cierre (function closure). Peter Landin introdujo el término en 1964 para una función emparejada con el entorno necesario para evaluarla.

## Intención

Permitir que una función lleve su propio contexto (configuración, dependencias o estado mutable privado) sin pasar ese contexto en cada llamada y sin exponérselo a nadie más.

## Problema

Un sitio de entradas retiene asientos en un carrito de compras durante unos minutos mientras el cliente paga. La primera versión guardaba las retenciones en variables a nivel de módulo:

```typescript
const holds = new Map<string, { seat: string; expiresAt: number }>();
let holdMinutes = 10;

export function holdSeat(cartId: string, seat: string) { /* reads and writes holds and holdMinutes */ }
export function releaseSeat(cartId: string) { /* ... */ }
```

Esto funciona hasta que deja de funcionar. La suite de pruebas comparte un solo mapa `holds`, así que las pruebas interfieren entre sí y deben ejecutarse en un orden fijo. Un segundo recinto con una política de 5 minutos necesita sus propias retenciones, pero solo hay un mapa y un `holdMinutes`, así que alguien añade un parámetro `venueId` a cada función y un mapa de mapas. Un script de depuración asigna `holdMinutes = 0` «temporalmente» y se va a producción. Cualquier cosa en el módulo puede alcanzar el mapa y mutarlo directamente, así que los invariantes como «un asiento tiene como máximo una retención» son tan fuertes como la línea más descuidada del archivo.

El estado terminó siendo global porque nadie le dio un hogar más pequeño. Las clases son uno de esos hogares. Las clausuras son otro, y en JavaScript llegaron primero.

## Contexto y fuerzas

- **Algunas funciones necesitan contexto privado.** La configuración, las dependencias, las cachés y los contadores pertenecen a una función específica o a una instancia específica, no a todo el módulo.
- **Las variables globales las comparten todos.** El estado mutable a nivel de módulo crea acoplamiento oculto, rompe el aislamiento de las pruebas y no puede tener dos instancias (consulta [Datos globales](../datos-globales/)).
- **Pasar el contexto en cada llamada es ruidoso.** Pasar un objeto de configuración a través de cada llamada es honesto pero repetitivo.
- **El encapsulamiento necesita hacerse cumplir.** Una convención de nombres como un prefijo de guion bajo no impide que nadie toque los datos.
- **El estado capturado vive tanto como la función.** Nada de lo que retiene una clausura puede recolectarse como basura mientras la clausura sea alcanzable.
- **El estado capturado mutable sigue siendo estado compartido.** Dos clausuras sobre la misma variable ven las escrituras de la otra, lo que es poderoso y fácil de hacer mal.

## Solución

Crea el contexto dentro de una función (una fábrica) y devuelve una o más funciones internas que lo usen. Como JavaScript y TypeScript usan [alcance léxico](https://en.wikipedia.org/wiki/Scope_(computer_science)), cada función interna puede referirse a las variables de la función que la encierra, y el entorno de ejecución mantiene vivas esas variables mientras sea alcanzable cualquier función interna que se refiera a ellas. Cada llamada a la fábrica crea un conjunto nuevo de variables, así que cada conjunto de funciones devueltas tiene su propio estado privado.

Los participantes son:

- **Fábrica (función que encierra)**: declara las variables capturadas y devuelve las funciones internas.
- **Entorno capturado**: las variables del alcance de la fábrica a las que se refieren las funciones internas, técnicamente sus [variables libres](https://en.wikipedia.org/wiki/Free_variables_and_bound_variables).
- **Funciones internas (las clausuras)**: las operaciones que se exponen a quienes llaman; el único código que puede alcanzar el entorno capturado.
- **Quien llama**: usa las funciones devueltas y no tiene acceso directo al entorno.

Las clausuras y los objetos son dos vistas de la misma idea: datos empaquetados con las operaciones que pueden tocarlos. Una clase con campos privados y una fábrica que devuelve clausuras pueden expresar el mismo diseño. Las clausuras dan privacidad real sin ninguna palabra clave y funcionan de forma natural con las funciones como valores; las clases dan un tipo con nombre, `instanceof`, herencia y una mejor visualización en el depurador. Los campos `#private` de TypeScript y el patrón [Datos privados de clase](../datos-privados-de-clase/) son el equivalente del lado de las clases.

Las clausuras también están debajo de varias otras entradas. La [Aplicación parcial](../aplicación-parcial/) y la [Currificación](../currificación/) funcionan porque la función devuelta cierra sobre los argumentos ya aportados. Las funciones que siguen el patrón [Función de orden superior](../función-de-orden-superior/) y devuelven funciones, como `withRetry` o `debounce`, usan clausuras para recordar su configuración. La [Memoización](../memoización/) suele guardar su caché en una clausura.

## Estructura

```mermaid
flowchart TB
    F["createSeatHolds(options)"] -- "creates" --> Env[("Captured environment: holds Map, options, clock")]
    F -- "returns" --> API["{ hold, release, isHeld }"]
    API --> H["hold(cart, seat)"]
    API --> R["release(cart)"]
    API --> I["isHeld(seat)"]
    H -. "reads and writes" .-> Env
    R -. "reads and writes" .-> Env
    I -. "reads" .-> Env
    Caller -- "calls" --> API
```

La fábrica se ejecuta una vez por instancia y crea el entorno. Las tres funciones devueltas comparten ese entorno, y nada más puede alcanzarlo: quien llama tiene las funciones, no el mapa. Una segunda llamada a la fábrica crea un segundo entorno independiente.

## Ejemplo

El almacén de retenciones de asientos se vuelve una fábrica. La configuración y el reloj se capturan una vez; el mapa `holds` es estado privado que solo las funciones devueltas pueden tocar.

```typescript
interface SeatHoldOptions {
  holdMinutes: number;
  maxSeatsPerCart: number;
  now?: () => number; // injectable clock for tests
}

interface SeatHolds {
  hold(cartId: string, seatId: string): { ok: true; expiresAt: Date } | { ok: false; reason: string };
  release(cartId: string): number;
  isHeld(seatId: string): boolean;
}

export function createSeatHolds({ holdMinutes, maxSeatsPerCart, now = Date.now }: SeatHoldOptions): SeatHolds {
  const holds = new Map<string, { cartId: string; expiresAt: number }>(); // seatId -> hold

  function isActive(seatId: string): boolean {
    const existing = holds.get(seatId);
    if (existing && existing.expiresAt <= now()) holds.delete(seatId); // lazy expiry
    return holds.has(seatId);
  }

  function seatsHeldBy(cartId: string): number {
    let count = 0;
    for (const [seatId, h] of holds) if (h.cartId === cartId && isActive(seatId)) count++;
    return count;
  }

  return {
    hold(cartId, seatId) {
      if (isActive(seatId) && holds.get(seatId)!.cartId !== cartId) {
        return { ok: false, reason: `seat ${seatId} is held by another cart` };
      }
      if (!holds.has(seatId) && seatsHeldBy(cartId) >= maxSeatsPerCart) {
        return { ok: false, reason: `limit of ${maxSeatsPerCart} seats per cart reached` };
      }
      const expiresAt = now() + holdMinutes * 60_000;
      holds.set(seatId, { cartId, expiresAt });
      return { ok: true, expiresAt: new Date(expiresAt) };
    },
    release(cartId) {
      let released = 0;
      for (const [seatId, h] of holds) {
        if (h.cartId === cartId) {
          holds.delete(seatId);
          released++;
        }
      }
      return released;
    },
    isHeld: isActive,
  };
}
```

Cada recinto obtiene su propia instancia con su propia política, y las pruebas crean una instancia fresca con un reloj falso en lugar de compartir un mapa a nivel de módulo:

```typescript
const arena = createSeatHolds({ holdMinutes: 10, maxSeatsPerCart: 8 });
const jazzClub = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 4 });

arena.hold("cart-1", "A-12");
jazzClub.hold("cart-9", "A-12"); // different venue, independent state

// Test with a controllable clock captured by the closure.
let fakeNow = Date.parse("2026-12-11T19:00:00Z");
const holds = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 2, now: () => fakeNow });

console.log(holds.hold("cart-a", "B-1"));       // { ok: true, expiresAt: 2026-12-11T19:05:00.000Z }
console.log(holds.hold("cart-b", "B-1"));       // { ok: false, reason: "seat B-1 is held by another cart" }
fakeNow += 5 * 60_000;
console.log(holds.hold("cart-b", "B-1").ok);    // true: the first hold expired
```

Fíjate en el reloj de la prueba: `() => fakeNow` es en sí mismo una clausura sobre una variable `let`, así que adelantar `fakeNow` cambia lo que ve el almacén, sin temporizadores y sin dormir.

Dos clausuras más pequeñas aparecen en casi toda base de código. `once` garantiza que un inicializador se ejecute una sola vez, lo que es una forma compacta de [Inicialización diferida](../inicialización-diferida/), y un manejador con debounce recuerda su temporizador pendiente:

```typescript
export function once<T>(init: () => T): () => T {
  let cell: { value: T } | undefined; // undefined until the first call
  return () => (cell ??= { value: init() }).value;
}

export function debounce<Args extends unknown[]>(fn: (...args: Args) => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args): void => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const getPricingClient = once(() => new PricingClient(process.env.PRICING_URL ?? "http://localhost:8080"));
const saveSeatFilter = debounce((query: string) => void fetch(`/api/filters?q=${encodeURIComponent(query)}`), 300);

declare class PricingClient { constructor(baseUrl: string) }
```

## Cuándo usarlo

- Una función necesita configuración o dependencias fijadas una vez y usadas en cada llamada: fábricas de manejadores, validadores, formateadores y clientes de API.
- Necesitas estado privado con encapsulamiento real, con alcance de instancia en lugar de módulo: cachés, contadores, limitadores de tasa, descriptores de conexión, temporizadores pendientes.
- Devolver funciones desde una [Función de orden superior](../función-de-orden-superior/): envoltorios como `withRetry`, `debounce`, `throttle` y `once`.
- Callbacks y manejadores de eventos que necesitan valores del código que los registró.
- Construir un pequeño módulo de operaciones relacionadas sobre datos privados compartidos, como en el clásico patrón [Módulo](../módulo/) de JavaScript, cuando una clase no añadiría nada.

## Cuándo no usarlo

- El estado capturado es grande y la clausura vive mucho tiempo (un listener de eventos global, una entrada de caché). Capturar un objeto grande por accidente lo mantiene en memoria; captura solo los campos que necesitas.
- Varias piezas de código deben coordinarse alrededor de variables capturadas mutables. Eso es [Estado mutable compartido](../estado-mutable-compartido/) en un lugar menos visible, y es más difícil de inspeccionar que los campos de un objeto.
- Necesitas un tipo con nombre, revisiones con `instanceof`, herencia, serialización o una salida legible en el depurador. Una clase con campos `#private` atiende mejor esas necesidades.
- Se crean muchas instancias en un camino caliente. Cada llamada a la fábrica asigna objetos de función nuevos; los métodos de clase viven una vez en el prototipo y se comparten.
- El «contexto» en realidad es un parámetro que varía en cada llamada. Capturarlo hace que la función mienta sobre sus entradas; pásalo de forma explícita y mantén la función como una [Función pura](../función-pura/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Privacidad real: las variables capturadas son inalcanzables desde fuera | El estado capturado es invisible en las firmas y difícil de inspeccionar en un depurador |
| Cada llamada a la fábrica crea estado independiente; no hay variables globales | Las capturas accidentales causan fugas de memoria en los manejadores de vida larga |
| La configuración se fija una vez, así que los puntos de llamada se mantienen cortos | Cada instancia asigna sus propios objetos de función |
| Encaja de forma natural con los callbacks, los envoltorios y las funciones como valores | Las capturas mutables pueden quedar desactualizadas o competir, especialmente en los frameworks de interfaz |
| Hace posibles la currificación, la aplicación parcial y la memoización | No hay tipo con nombre ni `instanceof`; el tipado estructural debe llevar el contrato |

La tensión central está entre el encapsulamiento y la visibilidad. Una clausura esconde por completo su entorno, lo que protege los invariantes y elimina las variables globales. Ese mismo ocultamiento hace que el entorno sea difícil de ver cuando algo sale mal: no puedes registrar `holds` desde fuera, y un depurador lo muestra solo como una entrada de alcance. Mantén pequeñas las clausuras, captura lo menos posible, prefiere las capturas inmutables (configuración, dependencias) sobre las mutables, y cambia a una clase cuando el estado oculto crezca lo suficiente como para que necesites verlo.

## Notas de implementación

- **Las clausuras capturan variables, no valores.** Una clausura ve el valor actual de una variable capturada cuando se ejecuta, no el valor en el momento de crearse. Esto es lo que hace funcionar el reloj falso, y lo que hace posibles los errores de valores desactualizados.
- **El error clásico del bucle.** Con `var`, todos los callbacks creados en un bucle comparten una variable y ven su valor final. `let` y `const` crean un enlace nuevo por iteración, así que el código moderno evita el error por defecto.
- **Clausuras desactualizadas en los frameworks de interfaz.** Un efecto o callback de React captura las props y el estado del renderizado que lo creó. Si sobrevive a ese renderizado (un intervalo, una suscripción), sigue leyendo valores antiguos. Los arrays de dependencias, las actualizaciones de estado funcionales y los refs existen para gestionar esto.
- **Cuidado con lo que capturas.** Un manejador definido dentro de una función que también tiene un búfer de 50 MB puede mantener vivo ese búfer. Los motores en general solo retienen las variables a las que se refiere la clausura, pero las clausuras creadas en el mismo alcance pueden compartir un entorno, así que una variable grande referida por cualquiera de ellas puede retenerse mientras sobreviva cualquiera.
- **Quita los listeners.** Los listeners de eventos y los temporizadores son clausuras registradas con objetos de vida larga. Cancela la suscripción al desmontar para evitar fugas.
- **Devuelve una interfaz con tipos.** Declara el tipo de retorno de la fábrica (`SeatHolds` arriba) para que quienes llaman dependan de un contrato en lugar de lo que la fábrica haya devuelto por casualidad.
- **Prueba a través de las funciones devueltas.** Inyecta relojes, fuentes de aleatoriedad y E/S como argumentos de la fábrica para que las pruebas puedan controlar el entorno capturado.

## Usos conocidos

- Scheme, diseñado por Gerald Sussman y Guy Steele en 1975, fue el primer Lisp muy conocido con alcance léxico y clausuras como característica central.
- El patrón de módulo de JavaScript y las expresiones de función invocadas inmediatamente usaban clausuras para crear estado privado antes de que existieran los módulos ES y los campos de clase privados.
- Los hooks de React: cada función que se pasa a `useEffect` o `useCallback` es una clausura sobre las props y el estado de un renderizado particular.
- `debounce`, `throttle`, `once` y `memoize` de Lodash guardan sus temporizadores y cachés en clausuras.
- Las lambdas y las clases internas anónimas de Java, las lambdas de C#, las funciones anidadas de Python y las clausuras de Rust capturan todas variables de su alcance envolvente, con reglas propias de cada lenguaje sobre la mutabilidad.

## Patrones relacionados

- [Función de orden superior](../función-de-orden-superior/): las funciones que devuelven funciones dependen de las clausuras para recordar sus argumentos.
- [Aplicación parcial](../aplicación-parcial/): una función aplicada parcialmente es una clausura sobre los argumentos fijos.
- [Currificación](../currificación/): cada paso de una función currificada cierra sobre los argumentos aportados antes de él.
- [Módulo](../módulo/): el patrón de módulo clásico de JavaScript es una clausura que devuelve una interfaz pública.
- [Datos privados de clase](../datos-privados-de-clase/): la forma basada en clases de obtener el mismo encapsulamiento.
- [Memoización](../memoización/): normalmente guarda su caché en una clausura alrededor de la función memoizada.
- [Inicialización diferida](../inicialización-diferida/): `once` es inicialización diferida implementada con una clausura.
- [Estado mutable compartido](../estado-mutable-compartido/): en lo que se convierten las clausuras sobre variables mutables cuando muchas partes escriben en ellas.

## Referencias y lecturas adicionales

- Wikipedia, «Closure (computer programming)». <https://en.wikipedia.org/wiki/Closure_(computer_programming)>
- Peter J. Landin, «The Mechanical Evaluation of Expressions», *The Computer Journal* 6(4), 1964. Introduce el término «closure». <https://doi.org/10.1093/comjnl/6.4.308>
- Gerald Jay Sussman y Guy L. Steele Jr., «Scheme: An Interpreter for Extended Lambda Calculus», MIT AI Memo 349, 1975.
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. La sección 3.1, «Assignment and Local State», construye cuentas bancarias a partir de procedimientos con estado local. <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- MDN Web Docs, «Closures». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures>
- Kyle Simpson, *You Don't Know JS: Scope & Closures*, O'Reilly Media, 2014. <https://github.com/getify/You-Dont-Know-JS>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008. El capítulo 4 cubre las clausuras y el patrón de módulo.
- Wikipedia, «Funarg problem», sobre por qué devolver funciones requiere mantener vivo su entorno. <https://en.wikipedia.org/wiki/Funarg_problem>
- Wikipedia, «Immediately invoked function expression». <https://en.wikipedia.org/wiki/Immediately_invoked_function_expression>
