---
title: Función pura
slug: función-pura
category: functional
kind: pattern
summary: Una función cuyo resultado depende solo de sus argumentos y que no cambia nada fuera de sí misma, así que la misma entrada siempre da la misma salida.
aliases:
  - Función sin efectos secundarios
  - Cálculo
  - Pure Function
  - Side-effect-free function
  - Calculation
tags:
  - functional-programming
  - referential-transparency
  - testability
  - side-effects
related:
  - núcleo-funcional-capa-imperativa
  - objeto-inmutable
  - memoización
  - función-de-orden-superior
  - composición-de-funciones
  - reductor
  - separación-de-comandos-y-consultas
  - datos-mutables
---
# Función pura

## Resumen

Una función pura calcula su resultado a partir de sus argumentos y de nada más, y no tiene ningún efecto observable sobre el mundo al hacerlo: no escribe en estado compartido, no hace E/S, no muta sus entradas. Llámala dos veces con los mismos argumentos y obtienes la misma respuesta dos veces. Esa única garantía hace que la función sea trivial de probar, segura para guardar en caché, segura para ejecutar en paralelo y fácil de razonar de forma aislada.

## También conocido como

Función sin efectos secundarios (side-effect-free function). *Grokking Simplicity* de Eric Normand llama a las funciones puras «cálculos» (calculations), en contraste con las «acciones» (código cuyo resultado depende de cuándo o cuántas veces se ejecuta) y los simples «datos».

## Intención

Separar la parte de un programa que decide qué debe pasar de la parte que hace que pase, para que la parte que decide pueda entenderse, probarse y reutilizarse sin una base de datos, un reloj, una red ni un orden particular de llamadas.

## Problema

Considera una función que le pone precio a un pedido en un negocio de suscripciones. Parece inofensiva:

```typescript
async function priceOrder(order: Order): Promise<number> {
  const customer = await db.customers.find(order.customerId);
  let total = 0;
  for (const line of order.lines) {
    if (new Date().getMonth() === 11) line.unitPriceCents *= 0.9; // December sale
    total += line.unitPriceCents * line.quantity;
  }
  if (customer.loyaltyTier === "gold") total *= 0.95;
  metrics.increment("orders.priced");
  order.totalCents = Math.round(total);
  return order.totalCents;
}
```

La regla de negocio (un descuento de diciembre y luego un descuento por fidelización) son unas ocho líneas. Todo lo demás es enredo. El resultado depende de la base de datos, del reloj del sistema y de lo que haya dejado quien llama en `order.lines`. Muta los precios de las líneas del pedido, así que llamarla dos veces en diciembre descuenta dos veces. Incrementa una métrica, así que un reintento infla tus paneles. Para probar la regla de diciembre necesitas un fixture de base de datos, una forma de falsear la fecha y un stub de métricas, y la prueba aun así se rompe en cuanto alguien reutiliza el objeto del pedido.

Cuando un informe de error dice «a los clientes gold se les cobró de más el día 31», no puedes responder leyendo la función. Tienes que reconstruir el estado del mundo en ese momento.

## Contexto y fuerzas

- **Los programas deben tener efectos.** Un sistema que no lee nada y no escribe nada es inútil. La meta es ubicar los efectos, no abolirlos.
- **Las reglas de negocio son las que más cambian.** La lógica de precios, de elegibilidad y de programación es donde caen la mayoría de las ediciones y de los errores, así que ese código es el que más se beneficia de ser fácil de probar.
- **Las entradas ocultas impiden razonar.** Una función que lee el reloj, una variable global o un singleton tiene más entradas de las que admite su firma.
- **Las salidas ocultas impiden reutilizar.** Una función que muta sus argumentos o escribe en un registro no puede llamarse de forma especulativa, dos veces o en paralelo sin consecuencias.
- **La concurrencia multiplica el coste del estado compartido.** El código que no toca nada compartido no necesita candados.
- **Copiar tiene un precio.** Evitar la mutación significa construir valores nuevos, lo que cuesta asignaciones y, en los bucles calientes, tiempo medible.

## Solución

Escribe la lógica de decisión como funciones que cumplan dos reglas:

1. **Determinismo.** El valor de retorno depende solo de los argumentos. Nada de leer variables globales, estado mutable del módulo, el reloj, generadores de números aleatorios, variables de entorno o E/S.
2. **Sin efectos secundarios.** La función no cambia nada observable fuera de sus propias variables locales: no muta sus argumentos, no escribe archivos, no envía solicitudes, no registra, ni lanza excepciones que dependan de estado oculto.

Una función que cumple ambas reglas tiene [transparencia referencial](https://en.wikipedia.org/wiki/Referential_transparency): puedes reemplazar cualquier llamada con su resultado sin cambiar el significado del programa. Esa propiedad es lo que te permite guardarla en caché ([Memoización](../memoización/)), reordenarla, ejecutarla en otro hilo o borrar una llamada cuyo resultado no se usa.

Los participantes son:

- **Funciones puras del núcleo**: los cálculos, que reciben todo lo que necesitan como argumentos y devuelven valores nuevos.
- **Entradas como valores**: datos que se pasan, idealmente inmutables (consulta [Objeto inmutable](../objeto-inmutable/)), incluidas las cosas que antes estaban ocultas, como «ahora» o una semilla aleatoria.
- **Capa impura**: el código exterior delgado que reúne las entradas (consultas, lecturas del reloj, solicitudes), llama al núcleo puro y realiza los efectos resultantes. Gary Bernhardt nombró esta disposición [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/).

La pureza es una propiedad de lo que quien llama puede observar. Una función puede usar internamente un array mutable local o un bucle `for` y seguir siendo pura, siempre que nada de fuera pueda notarlo.

## Estructura

```mermaid
flowchart LR
    subgraph Shell["Impure shell"]
        A[Load customer and order] --> B[Read clock]
        E[Save priced order] --> F[Emit metric]
    end
    subgraph Core["Pure core"]
        C["priceOrder(order, customer, now)"]
    end
    B --> C
    A --> C
    C -- "PricedOrder (new value)" --> E
```

La capa hace primero todas las lecturas, le entrega valores simples a la función pura, recibe de vuelta un valor nuevo y luego hace todas las escrituras. Las flechas hacia el núcleo llevan cada entrada que necesita el cálculo, incluida la hora. Nada dentro del núcleo apunta hacia afuera excepto su valor de retorno.

## Ejemplo

Las reglas de precios se vuelven un conjunto de pequeñas funciones puras que reciben un argumento `now` en lugar de llamar a `new Date()` y devuelven un pedido con precio nuevo en lugar de mutar la entrada.

```typescript
type LoyaltyTier = "none" | "silver" | "gold";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

interface Customer {
  readonly id: string;
  readonly loyaltyTier: LoyaltyTier;
}

interface PricedLine extends OrderLine {
  readonly discountedUnitCents: number;
  readonly lineTotalCents: number;
}

interface PricedOrder {
  readonly orderId: string;
  readonly lines: readonly PricedLine[];
  readonly subtotalCents: number;
  readonly loyaltyDiscountCents: number;
  readonly totalCents: number;
}

const LOYALTY_RATE: Readonly<Record<LoyaltyTier, number>> = { none: 0, silver: 0.02, gold: 0.05 };

export function seasonalRate(now: Date): number {
  return now.getUTCMonth() === 11 ? 0.1 : 0;
}

export function priceLine(line: OrderLine, seasonal: number): PricedLine {
  const discountedUnitCents = Math.round(line.unitPriceCents * (1 - seasonal));
  return { ...line, discountedUnitCents, lineTotalCents: discountedUnitCents * line.quantity };
}

export function priceOrder(order: Order, customer: Customer, now: Date): PricedOrder {
  const seasonal = seasonalRate(now);
  const lines = order.lines.map((line) => priceLine(line, seasonal));
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const loyaltyDiscountCents = Math.round(subtotalCents * LOYALTY_RATE[customer.loyaltyTier]);
  return {
    orderId: order.id,
    lines,
    subtotalCents,
    loyaltyDiscountCents,
    totalCents: subtotalCents - loyaltyDiscountCents,
  };
}
```

`LOYALTY_RATE` es una constante a nivel de módulo, lo que está bien: la pureza prohíbe depender de un estado que puede cambiar, no de valores fijos. La capa es dueña de cada efecto y los ejecuta en un orden claro:

```typescript
interface Deps {
  loadOrder(id: string): Promise<Order>;
  loadCustomer(id: string): Promise<Customer>;
  savePricing(priced: PricedOrder): Promise<void>;
  clock(): Date;
  metrics: { increment(name: string): void };
}

export async function handlePriceOrder(orderId: string, deps: Deps): Promise<PricedOrder> {
  const order = await deps.loadOrder(orderId);
  const customer = await deps.loadCustomer(order.customerId);
  const priced = priceOrder(order, customer, deps.clock()); // the only line with business rules
  await deps.savePricing(priced);
  deps.metrics.increment("orders.priced");
  return priced;
}
```

Probar las reglas ahora no necesita fixtures, falsificaciones ni código asíncrono. Una tabla de entradas y salidas esperadas es toda la prueba:

```typescript
import assert from "node:assert/strict";

const order: Order = {
  id: "ord-1001",
  customerId: "cus-7",
  lines: [
    { sku: "TEA-OOLONG", quantity: 2, unitPriceCents: 1_250 },
    { sku: "MUG-STONE", quantity: 1, unitPriceCents: 1_800 },
  ],
};
const gold: Customer = { id: "cus-7", loyaltyTier: "gold" };

const december = priceOrder(order, gold, new Date("2026-12-31T23:00:00Z"));
assert.equal(december.subtotalCents, 3_870); // 1125*2 + 1620
assert.equal(december.loyaltyDiscountCents, 194);
assert.equal(december.totalCents, 3_676);

const june = priceOrder(order, gold, new Date("2026-06-15T12:00:00Z"));
assert.equal(june.totalCents, 4_085);

// Calling it again changes nothing: same inputs, same output, input untouched.
assert.deepEqual(priceOrder(order, gold, new Date("2026-06-15T12:00:00Z")), june);
assert.equal(order.lines[0].unitPriceCents, 1_250);
```

El informe de error de «cobrados de más el día 31» ahora es una prueba de una línea: pasa el cliente, el pedido y la marca de tiempo del registro. Fíjate también en que la prueba expone una pregunta real que el código antiguo escondía: ¿la revisión de diciembre debería usar UTC o la zona horaria del cliente? Como `now` es un argumento explícito, la decisión es visible en la firma en lugar de estar enterrada en una llamada a `new Date()`.

## Cuándo usarlo

- Reglas de negocio: precios, impuestos, descuentos, elegibilidad, programación, enrutamiento, validación y revisiones de permisos.
- Transformación de datos: mapear cargas útiles de API a objetos de dominio, dar formato, analizar, agregar y construir informes.
- Transiciones de estado, como un [Reductor](../reductor/) que calcula el siguiente estado de la aplicación a partir del estado actual y un evento.
- Cualquier cosa que quieras guardar en caché, reintentar, ejecutar de forma especulativa o ejecutar en paralelo.
- Código que es difícil de probar porque lee el reloj, números aleatorios o la configuración; pásalos como argumentos en su lugar.
- El renderizado de interfaces en bibliotecas que suponen pureza, como los componentes de React, que la documentación de React te pide mantener puros.

## Cuándo no usarlo

- El trabajo es el efecto mismo: escribir en una base de datos, enviar un correo, publicar un mensaje. Envolver ese código en una seudopureza solo mueve el efecto a algún lugar más difícil de ver. Mantenlo en la capa, pequeño y obvio.
- Bucles calientes sobre datos grandes donde asignar arrays u objetos nuevos en cada paso domina el tiempo de ejecución y el perfilado lo demuestra. La mutación local y contenida dentro de una función que sigue siendo pura en su frontera suele ser el compromiso correcto.
- Código de pegamento delgado sin decisiones. Dividir un manejador de tres líneas en una parte pura y una impura agrega nombres sin agregar claridad.
- Cuando pasar un valor a través de muchas capas (un reloj, un logger) distorsionaría cada firma. Inyecta una dependencia en la capa, o usa una [Clausura](../clausura/) o la [Aplicación parcial](../aplicación-parcial/) para atarlo una vez, en lugar de pasarlo a través de veinte funciones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas son tablas de entradas y salidas, sin mocks ni fixtures | Las entradas ocultas (hora, configuración, aleatoriedad) deben volverse parámetros explícitos |
| Seguras para guardar en caché, reintentar, reordenar y paralelizar | Construir valores nuevos en lugar de mutar cuesta asignaciones |
| Los errores se reproducen solo con las entradas registradas | Requiere disciplina: un `console.log` perdido o una lectura de una global rompe la garantía, y TypeScript no te lo dirá |
| Fáciles de componer en funciones más grandes con comportamiento predecible | Empujar los efectos a los bordes puede significar reestructurar bastante el código existente |
| Quienes leen pueden entender una función solo con su firma y su cuerpo | Las actualizaciones inmutables profundamente anidadas se vuelven verbosas sin auxiliares como una [Lente](../lente/) |

La tensión central está entre la honestidad y la conveniencia. Leer `new Date()` o una configuración global en lo profundo de una función es conveniente: una línea, sin plomería. Hacer explícitas esas entradas es honesto: la firma ahora dice la verdad sobre de qué depende la función, y cada quien que llama paga un pequeño coste por aportarlas. Paga ese coste donde viven las reglas, porque es ahí donde vas a depurar, y deja que la capa exterior se mantenga abiertamente impura.

## Notas de implementación

- **TypeScript no hace cumplir la pureza.** Usa propiedades `readonly` y `ReadonlyArray` para que la mutación accidental sea un error de compilación, y reglas de lint (por ejemplo, reglas de ESLint contra la reasignación de parámetros) para atrapar el resto.
- **La impureza oculta se esconde en llamadas ordinarias.** `Date.now()`, `Math.random()`, `crypto.randomUUID()`, `process.env`, `Array.prototype.sort` (que ordena en el lugar) y leer una variable mutable del módulo rompen todos la pureza. Prefiere `toSorted`, `toReversed` y copias con spread.
- **Las excepciones son una zona gris.** Lanzar una excepción por un error de programación (un estado imposible) suele aceptarse. Para los fallos esperados, devolver un valor como el [Tipo resultado](../tipo-resultado/) mantiene visible en el tipo el desenlace de la función.
- **Registrar es un efecto.** Si necesitas diagnósticos de una función pura, devuélvelos como parte del resultado, o registra en la capa antes y después de la llamada.
- **La pureza se trata de lo observable.** Las cachés internas de memoización y los acumuladores mutables locales están bien cuando ningún quien llama puede observarlos.
- **Las funciones puras hacen pareja con la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/).** Las consultas que devuelven valores sin cambiar el estado son candidatas naturales a la pureza; los comandos pertenecen a la capa.
- **Prueba con propiedades.** Como las funciones puras son deterministas, las herramientas de pruebas basadas en propiedades pueden llamarlas miles de veces con entradas generadas y revisar invariantes como «el total nunca es negativo».

## Usos conocidos

- Haskell hace cumplir la pureza en el sistema de tipos: las funciones que hacen E/S deben decirlo en su tipo mediante el tipo `IO`.
- Redux exige que los reductores sean funciones puras del estado anterior y una acción; su página «Three Principles» lo dice explícitamente.
- React pide que los componentes y las funciones que se pasan a los actualizadores de estado sean puros, y su Strict Mode llama a algunos de ellos dos veces en desarrollo para sacar a la luz la impureza.
- Elm hace pura cada función y empuja los efectos a comandos y suscripciones que gestiona el entorno de ejecución.
- Los sistemas de compilación como Bazel dependen de acciones de compilación deterministas y herméticas para poder guardar en caché y reutilizar las salidas.

## Patrones relacionados

- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): la arquitectura que mantiene las funciones puras en el centro y los efectos en el borde.
- [Objeto inmutable](../objeto-inmutable/): las entradas inmutables le dificultan a una función mutar lo que se le dio.
- [Memoización](../memoización/): solo es segura para funciones puras, porque supone que la misma entrada da la misma salida.
- [Función de orden superior](../función-de-orden-superior/): las funciones de orden superior puras como `map` siguen siendo puras solo cuando las funciones que se les pasan lo son.
- [Composición de funciones](../composición-de-funciones/): componer funciones puras da una función pura cuyo comportamiento se desprende de sus partes.
- [Reductor](../reductor/): una función pura que calcula el siguiente estado a partir del actual.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el primo orientado a objetos que separa preguntar de cambiar.
- [Datos mutables](../datos-mutables/): el mal olor de código que las funciones puras ayudan a eliminar.

## Referencias y lecturas adicionales

- Wikipedia, «Pure function». <https://en.wikipedia.org/wiki/Pure_function>
- Wikipedia, «Side effect (computer science)». <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
- Eric Normand, *Grokking Simplicity: Taming Complex Software with Functional Thinking*, Manning, 2021. Organiza el código en acciones, cálculos y datos. <https://www.manning.com/books/grokking-simplicity>
- John Hughes, «Why Functional Programming Matters», *The Computer Journal* 32(2), 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Harold Abelson y Gerald Jay Sussman con Julie Sussman, *Structure and Interpretation of Computer Programs*, 2.ª edición, MIT Press, 1996. El capítulo 3 trata lo que cuestan en razonamiento la asignación y el estado local.
- Gary Bernhardt, «Boundaries», charla, 2012. Introduce el núcleo funcional con capa imperativa. <https://www.destroyallsoftware.com/talks/boundaries>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Documentación de React, «Keeping Components Pure». <https://react.dev/learn/keeping-components-pure>
- Documentación de Redux, «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, capítulo 3, «Pure Happiness with Pure Functions». <https://github.com/MostlyAdequate/mostly-adequate-guide>
