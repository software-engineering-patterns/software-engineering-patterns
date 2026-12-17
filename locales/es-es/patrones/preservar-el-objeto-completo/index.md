---
title: Preservar el objeto completo
slug: preservar-el-objeto-completo
category: refactorings
kind: refactoring
summary: Cuando un llamador saca varios valores de un objeto solo para pasárselos a una función, pasa el objeto mismo y deja que la función lea lo que necesita.
aliases:
  - Preserve Whole Object
tags:
  - refactoring
  - parameters
  - functions
  - coupling
related:
  - introducir-objeto-parámetro
  - lista-de-parámetros-larga
  - grupos-de-datos
  - envidia-de-funcionalidad
  - reemplazar-parámetro-con-consulta
  - cambiar-declaración-de-función
  - mover-función
  - ley-de-deméter
---
# Preservar el objeto completo

## Resumen

Preservar el objeto completo reemplaza un grupo de parámetros que se leyeron todos del mismo objeto con un solo parámetro: el objeto mismo. En lugar de `discountFor(customer.tier, customer.joinedAt, customer.lifetimeSpendCents)`, el llamador escribe `discountFor(customer)` y la función lee los tres valores por sí misma. Es una de las refactorizaciones de APIs de *Refactoring* de Martin Fowler, y acorta las listas de parámetros, quita de los llamadores el código duplicado que desempaca valores y hace a la función más resistente cuando después necesita un valor más del mismo objeto.

## Motivación

Busca el patrón donde un llamador desmonta un objeto solo para que una función vuelva a reunir las piezas. Al llamador no le importan las piezas; tiene un cliente y quiere un descuento. Cada llamada repite el mismo desempacado, y cada una es un lugar donde alguien puede pasar `customer.joinedAt` cuando quería `customer.lastOrderAt`, porque las dos son fechas y el compilador no las puede distinguir.

Pasar el objeto completo corrige varias cosas a la vez:

- **Listas de parámetros más cortas.** Una [Lista de parámetros larga](../lista-de-parámetros-larga/) es difícil de leer y fácil de equivocar, sobre todo cuando varios parámetros comparten un tipo. Un solo parámetro bien tipado es difícil de usar mal.
- **Menos desempacado duplicado.** Cada llamador que hacía `a.x, a.y, a.z` se reduce a `a`. Ese desempacado es un pedazo pequeño de [Código duplicado](../código-duplicado/), repetido en cada llamada.
- **Evolución más fácil.** Cuando la regla de descuento después dependa también de la región del cliente, cambias el cuerpo de la función y nada más. Con parámetros separados cambiarías cada llamador, que es la forma de la [Cirugía de escopeta](../cirugía-de-escopeta/).
- **Una señal más clara de dónde pertenece la lógica.** En cuanto la función recibe un `Customer` y se pasa todo el cuerpo haciéndole preguntas a ese cliente, queda claro que la lógica podría vivir en `Customer` mismo. Fowler lo señala directamente: cuando varias piezas de un objeto viajan juntas a una función, eso a menudo revela [Envidia de funcionalidad](../envidia-de-funcionalidad/), y el siguiente paso es [Mover función](../mover-función/).

La objeción habitual es el acoplamiento. Una función que recibe tres números no depende de nada; una función que recibe un `Customer` depende del tipo `Customer`. Esa objeción es real, y es la razón principal para no aplicar esta refactorización (ver abajo). Pero en la mayor parte del código de aplicación, la función ya conoce conceptualmente el objeto del dominio; los parámetros separados solo esconden ese hecho. En TypeScript también tienes un camino intermedio que otros lenguajes no tienen: gracias al [tipado estructural](https://en.wikipedia.org/wiki/Structural_type_system), puedes aceptar el objeto completo y declarar solo la rebanada que usas, por ejemplo `Pick<Customer, "tier" | "joinedAt" | "lifetimeSpendCents">`. Los llamadores pasan el objeto; la función se mantiene desacoplada de los campos que no lee.

Preservar el objeto completo se parece mucho a [Introducir objeto parámetro](../introducir-objeto-parámetro/), y es fácil confundirlas. Introducir objeto parámetro se aplica cuando un grupo de valores viaja junto pero todavía ningún objeto los guarda: creas un tipo nuevo para el grupo (ver [Grupos de datos](../grupos-de-datos/)). Preservar el objeto completo se aplica cuando el objeto ya existe y el llamador lo está desmontando. Si te descubres escribiendo un tipo nuevo `DiscountInputs` cuyos campos se copian directo de `Customer`, probablemente lo que quieres es Preservar el objeto completo.

## Mecánica

La segunda edición de Fowler describe una secuencia que mantiene el código funcionando en cada paso y que sirve incluso cuando no puedes cambiar a todos los llamadores a la vez.

1. **Crea una función vacía con la lista de parámetros que quieres.** Dale un nombre temporal fácil de buscar, como `discountForCustomer`. Recibe el objeto completo.
2. **Haz que la función nueva llame a la antigua.** En el cuerpo, desempaca el objeto y delega: `return discountFor(c.tier, c.joinedAt, c.lifetimeSpendCents)`. Ejecuta el verificador de tipos.
3. **Cambia cada llamador para que use la función nueva, uno a la vez.** Ejecuta las pruebas después de cada cambio. Algunos llamadores ahora pueden tener variables locales que solo existían para alimentar la llamada antigua; quítalas con [Eliminar código muerto](../eliminar-código-muerto/) o [Integrar variable](../integrar-variable/).
4. **Integra la función antigua en la nueva.** En cuanto nadie más llame a la original, aplica [Integrar función](../integrar-función/) para que la lógica viva en la función nueva y lea directamente del objeto.
5. **Renombra la función nueva con el nombre original** con [Cambiar declaración de función](../cambiar-declaración-de-función/), y actualiza a los llamadores. Los editores que admiten «Rename Symbol» lo hacen en un solo paso.

No todos los llamadores se tienen que mover. Si un llamador monta los valores a partir de varias fuentes (un formulario, el resultado de una consulta, un mensaje) en lugar de a partir de un solo objeto, déjalo por ahora con la función antigua. Puedes conservar las dos funciones lado a lado mientras migras, y decidir después si ese llamador debería construir un objeto apropiado o conservar la versión con primitivos.

Si tu editor admite «Change Signature» con expresiones predeterminadas, a veces puede hacer los pasos 1 a 4 de una sola vez. Revisa el resultado, porque las herramientas a veces dejan en las llamadas las variables locales que ya no se usan.

## Ejemplo

Un negocio de suscripciones calcula un descuento de fidelización al renovar un plan. La regla depende del nivel del cliente, de cuánto tiempo lleva siendo cliente y de cuánto ha gastado.

```typescript
type Tier = "basic" | "plus" | "pro";

interface Customer {
  id: string;
  name: string;
  tier: Tier;
  joinedAt: Date;
  lifetimeSpendCents: number;
  region: "us" | "eu" | "apac";
}

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function loyaltyDiscountRate(
  tier: Tier,
  joinedAt: Date,
  lifetimeSpendCents: number,
  asOf: Date,
): number {
  const years = (asOf.getTime() - joinedAt.getTime()) / MS_PER_YEAR;
  let rate = tier === "pro" ? 0.05 : tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (lifetimeSpendCents >= 500_000) rate += 0.03;
  return Math.min(rate, 0.1);
}
```

Tres lugares distintos la llaman: el trabajo de renovación, la página de pago y el panel de la cuenta que muestra una vista previa del precio del año siguiente.

```typescript
// renewal job
const rate = loyaltyDiscountRate(
  customer.tier,
  customer.joinedAt,
  customer.lifetimeSpendCents,
  runDate,
);

// account dashboard
const preview = loyaltyDiscountRate(
  account.owner.tier,
  account.owner.joinedAt,
  account.owner.lifetimeSpendCents,
  new Date(),
);
```

Cada llamador desempaca los mismos tres campos en el mismo orden. Ahora el negocio quiere que los clientes de la UE reciban un punto porcentual extra. Con la firma actual, eso significa un cuarto parámetro derivado del cliente y una edición en cada llamada.

**Pasos 1 y 2: una función nueva que delega.**

```typescript
export function loyaltyDiscountRateFor(customer: Customer, asOf: Date): number {
  return loyaltyDiscountRate(
    customer.tier,
    customer.joinedAt,
    customer.lifetimeSpendCents,
    asOf,
  );
}
```

**Paso 3: mueve a los llamadores, uno a la vez,** ejecutando las pruebas después de cada uno.

```typescript
const rate = loyaltyDiscountRateFor(customer, runDate);
const preview = loyaltyDiscountRateFor(account.owner, new Date());
```

**Pasos 4 y 5: integra y renombra.** Sin llamadores restantes en la función antigua, integra su cuerpo en la nueva y recupera el nombre original. Aquí es también donde TypeScript te deja acotar la dependencia. El tipo del parámetro nombra solo los campos que lee la regla, así que una prueba puede pasar un literal pequeño y la función no queda acoplada a `name` ni a `id`.

```typescript
export type LoyaltyProfile = Pick<
  Customer,
  "tier" | "joinedAt" | "lifetimeSpendCents" | "region"
>;

export function loyaltyDiscountRate(customer: LoyaltyProfile, asOf: Date): number {
  const years = (asOf.getTime() - customer.joinedAt.getTime()) / MS_PER_YEAR;
  let rate = customer.tier === "pro" ? 0.05 : customer.tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (customer.lifetimeSpendCents >= 500_000) rate += 0.03;
  if (customer.region === "eu") rate += 0.01;
  return Math.min(rate, 0.1);
}
```

La regla de la UE cayó en un solo lugar. Los llamadores no cambiaron, porque ya pasaban el cliente.

```typescript
const rate = loyaltyDiscountRate(customer, runDate);

// In a unit test, a literal that satisfies the narrowed type is enough.
const rateForTest = loyaltyDiscountRate(
  { tier: "plus", joinedAt: new Date("2021-01-01"), lifetimeSpendCents: 120_000, region: "eu" },
  new Date("2026-01-01"),
);
```

Fíjate en que `asOf` se quedó como parámetro. No viene del cliente, y pasarlo mantiene a la función determinista y fácil de probar. Ese es un uso deliberado de [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/): la fecha es una entrada, no algo que la función debería buscar.

Ahora mira el cuerpo. Cada línea le hace una pregunta al cliente. Es una pista de que la regla podría pertenecer a una clase `Customer` o `LoyaltyProfile` como método, y aplicar [Mover función](../mover-función/) la llevaría ahí. Si dar ese paso o no depende de si tu código modela a los clientes como datos simples o como objetos ricos; las dos opciones son razonables.

## Cuándo usarlo

- **Cuando los llamadores sacan dos o más valores del mismo objeto solo para pasarlos.** El `x.a, x.b, x.c` repetido en cada llamada es la señal más clara.
- **Cuando es probable que la función necesite más datos de ese objeto después.** Las reglas de negocio crecen. Pasar el objeto significa que el siguiente campo es un cambio a una sola función, no a cada llamador.
- **Cuando varios parámetros comparten un tipo y es fácil intercambiarlos.** Dos fechas o tres números seguidos son un accidente esperando a pasar; un solo parámetro de objeto no se puede pasar en el orden equivocado.
- **Cuando te preparas para mover lógica al objeto.** Recibir primero el objeto completo hace explícita la dependencia de la función en él, lo que prepara [Mover función](../mover-función/) para curar la [Envidia de funcionalidad](../envidia-de-funcionalidad/).
- **Cuando la función llamada ya depende del módulo del objeto.** Si la función vive en el mismo módulo o capa que el tipo, pasar el objeto no añade ningún acoplamiento nuevo.

## Cuándo no usarlo

- **Cuando la función no debe depender del tipo del objeto.** Una utilidad general, como un helper de diferencia de fechas o un formateador de monedas, no debería recibir un `Customer`. Pasar primitivos la mantiene reutilizable en todo el código. Acoplar un módulo de bajo nivel a un tipo del dominio de alto nivel invierte tus dependencias.
- **Cuando la función llamada vive en otro contexto delimitado o en otro servicio.** Pasar una entidad interna completa a través de una frontera de módulo, de paquete o de red filtra su forma. Envía solo los valores que el otro lado necesita, o un tipo dedicado que pertenezca a esa frontera.
- **Cuando la función usa un solo valor.** `formatTier(customer.tier)` es más claro que `formatTier(customer)`. La refactorización se gana su lugar con dos o más valores de la misma fuente.
- **Cuando no todos los llamadores tienen el objeto completo.** Si algunos llamadores construyen los valores a partir de un formulario, el resultado de una consulta o un mensaje, obligarlos a construir un `Customer` falso es peor que la lista de parámetros original. Usa [Introducir objeto parámetro](../introducir-objeto-parámetro/) para definir un tipo más pequeño que los dos lados puedan proporcionar, o acota el parámetro con `Pick`.
- **Cuando el objeto es mutable y compartido, y la función se ejecuta después.** Pasar un objeto a una función que lo guarda o que se ejecuta de forma asíncrona significa que la función ve el objeto como está en ese momento, no como estaba en la llamada. Si el llamador quería pasar una instantánea, pasa los valores o una copia.
- **Cuando ampliaría una superficie de seguridad o de privacidad.** Una función que registra o serializa sus argumentos ahora va a gestionar todo el objeto, incluidos campos como el correo o los datos de pago que nunca necesitó.

## Refactorización inversa

El catálogo de Fowler no nombra una inversa directa. En la práctica, cuando necesitas desacoplar una función de un tipo, cambias su firma para que reciba solo los valores que usa con [Cambiar declaración de función](../cambiar-declaración-de-función/), y los llamadores vuelven a desempaquetar el objeto. En TypeScript, acotar el tipo del parámetro con `Pick` o con una interfaz pequeña a menudo te da ese desacoplamiento sin cambiar las llamadas.

## Patrones relacionados

- [Introducir objeto parámetro](../introducir-objeto-parámetro/): la hermana para cuando todavía ningún objeto guarda los valores; crea uno, y después pásalo.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el olor de código que esta refactorización trata con más frecuencia.
- [Grupos de datos](../grupos-de-datos/): valores que siempre viajan juntos; si ya viven en un objeto, presérvalo.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): una función que lee muchos campos de un objeto puede pertenecer a ese objeto.
- [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/): quita un parámetro que la función puede derivar por sí misma, a menudo del objeto completo que ahora pasas.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): la refactorización general para cambiar la forma de las firmas, usada en el paso final de renombrado.
- [Mover función](../mover-función/): el seguimiento frecuente en cuanto la dependencia de la función en el objeto es explícita.
- [Ley de Deméter](../ley-de-deméter/): un recordatorio de pasar el objeto con el que la función habla directamente, no un dueño lejano por el que tendría que navegar.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», cubre Preserve Whole Object con la mecánica de la función que delega usada aquí. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Preserve Whole Object», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original del catálogo y el olor relacionado «Long Parameter List».
- Alexander Shvets, «Preserve Whole Object», Refactoring.Guru. <https://refactoring.guru/preserve-whole-object>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 7 habla de cómo elegir los parámetros de las rutinas y mantener cortas las listas de parámetros.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 3, «Functions», sobre los argumentos de las funciones y los objetos argumento.
- Manual de TypeScript, «Utility Types», incluido `Pick`. <https://www.typescriptlang.org/docs/handbook/utility-types.html>
- Wikipedia, «Coupling (computer programming)». <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
