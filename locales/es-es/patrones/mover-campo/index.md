---
title: Mover campo
slug: mover-campo
category: refactorings
kind: refactoring
summary: Mueve un campo del registro o clase donde vive al que de forma más natural es dueño de los datos, actualizando cada lector y escritor para que use el hogar nuevo.
aliases:
  - Move Field
tags:
  - refactoring
  - data-structures
  - cohesion
  - modularity
related:
  - mover-función
  - encapsular-variable
  - encapsular-registro
  - extraer-clase
  - introducir-aserción
  - grupos-de-datos
  - cirugía-de-escopeta
  - expandir-y-contraer
---
# Mover campo

## Resumen

Mover campo reubica un dato de un registro, clase u objeto a otro, y redirige cada lectura y escritura a la nueva ubicación. Es la contraparte para datos de [Mover función](../mover-función/). La razón habitual es que el campo describe un concepto distinto al que lo guarda ahora, así que mantenerlo ahí obliga a parámetros extra, actualizaciones duplicadas o copias inconsistentes. Fowler lo trata como uno de los movimientos más delicados del catálogo, porque los datos tienen más conexiones que el comportamiento: cada lector, cada escritor y a menudo una columna de base de datos.

## Motivación

Fred Brooks escribió en *The Mythical Man-Month* que mostrar tus tablas (las estructuras de datos) hace obvios los diagramas de flujo (el código). Fowler plantea algo parecido al motivar Mover campo: buena parte de la fuerza de un programa viene de sus [estructuras de datos](https://en.wikipedia.org/wiki/Data_structure). Cuando los datos tienen buena forma, el código que los usa es simple. Cuando tienen mala forma, el código tiene que compensar en todas partes: cargar valores extra, copiarlos entre objetos y mantener esas copias sincronizadas.

Rara vez aciertas con las estructuras de datos al primer intento. Aprendes el dominio conforme construyes, y un campo que parecía pertenecer a un cliente resulta pertenecer al contrato del cliente, o un valor que parecía por artículo resulta ser por pedido. Mover campo es cómo corriges eso en cuanto lo ves.

Señales de que un campo está en el lugar equivocado:

- **Siempre lo pasas junto con otro objeto.** Cada vez que le das a una función un `Account`, también le das `account.currency`, o al revés. Ese es el olor [Grupos de datos](../grupos-de-datos/), y el campo probablemente pertenece a la cosa con la que viaja.
- **Un cambio en un registro obliga a un cambio en otro.** Actualizar la categoría fiscal de un producto significa actualizar cada línea de pedido que la copió. Esa es la [Cirugía de escopeta](../cirugía-de-escopeta/) a nivel de datos.
- **Las copias se desvían.** El mismo hecho se guarda en dos lugares, y un informe de bug muestra que no coinciden. Un solo hogar es la cura, la forma en estructuras de datos de una [fuente única de verdad](https://en.wikipedia.org/wiki/Single_source_of_truth).
- **Una función se movió, y sus datos deberían seguirla.** Después de [Mover función](../mover-función/), la función puede volver a su hogar antiguo por un campo. Mover también ese campo termina el trabajo.
- **Un grupo de campos quiere su propia clase.** Cuando varios campos se mueven juntos, en realidad estás haciendo [Extraer clase](../extraer-clase/), que usa Mover campo para cada miembro.

Un caso especial e importante es mover un campo de muchas instancias a un objeto compartido. Si cada `Subscription` guarda su propia duración de prueba, pero esa duración en realidad es una propiedad del `Plan`, moverla al plan cambia el programa de «cada suscripción tiene un valor» a «todas las suscripciones de un plan comparten un valor». Eso solo es una refactorización si cada suscripción de un plan ya tiene el mismo valor. Lo demuestras primero, normalmente con una aserción, antes de quitar la copia por instancia.

## Mecánica

1. **Asegúrate de que el campo esté encapsulado.** Todas las lecturas y escrituras deberían pasar por accesores. Para un registro simple, aplica [Encapsular registro](../encapsular-registro/); para un solo campo o variable expuesto, [Encapsular variable](../encapsular-variable/). Ejecuta las pruebas. Este paso es lo que hace seguro el resto, porque después solo hay dos lugares (el getter y el setter) que tocan el campo directamente.
2. **Crea el campo y sus accesores en el destino.** Ejecuta el compilador.
3. **Asegúrate de que el origen pueda llegar al destino.** Normalmente un campo o una función existente te da el objeto destino. Si no, añade una referencia, o decide que el movimiento necesita otra forma.
4. **Si el destino es compartido, verifica que los valores coincidan.** Añade una aserción (ver [Introducir aserción](../introducir-aserción/)) en el setter o en el constructor de que el valor del origen es igual al del destino. Ejecuta las pruebas, y para datos importantes, ejecútala en producción durante un tiempo, registrando en logs en lugar de lanzar excepciones.
5. **Cambia los accesores del origen para que usen el campo del destino.** El getter lee del destino; el setter escribe en el destino (o, para un valor compartido, se quita). Ejecuta las pruebas.
6. **Quita el campo del origen.** Ejecuta las pruebas. Después considera si los llamadores deberían hablar directamente con el destino, y si es así, actualízalos y quita los accesores del origen.

Para los datos persistentes, añade un paso de esquema. Una columna no se puede mover en un solo despliegue sin tiempo fuera de servicio, así que usa [Expandir y contraer](../expandir-y-contraer/): añade la columna nueva, escribe en las dos, rellena, cambia las lecturas, deja de escribir en la columna antigua y por último bórrala. Cada fase es su propio despliegue, y el encapsulamiento con accesores del paso 1 es lo que mantiene pequeño el lado de la aplicación en cada fase.

## Ejemplo

Una empresa de software como servicio vende suscripciones en varios planes. Cuando se escribió el código, cada suscripción copiaba la duración de prueba del plan al crearse.

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
  ) {}
}

export class Subscription {
  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    public trialDays: number,
  ) {}

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}

// Somewhere in the signup flow
const TRIAL_DAYS_BY_PLAN: Record<string, number> = { starter: 14, team: 30, enterprise: 30 };

export function startSubscription(customerId: string, plan: Plan, now: Date): Subscription {
  return new Subscription(crypto.randomUUID(), customerId, plan, now, TRIAL_DAYS_BY_PLAN[plan.id] ?? 14);
}
```

La duración de prueba en realidad es una propiedad del plan: marketing la fija por plan, y la tabla de búsqueda en el flujo de registro es un segundo hogar informal para los datos del plan. Cuando marketing quiere una prueba de 21 días en el plan de equipos, alguien tiene que saber de esa tabla.

**Paso 1: encapsula.** `trialDays` es un campo público mutable. Hazlo privado detrás de accesores y revisa quién usa el setter. En este código, solo una herramienta de soporte lo escribe, para otorgar extensiones. Ese es un descubrimiento importante: algunas suscripciones difieren de su plan de forma legítima. Un campo compartido en el plan no puede modelar eso por sí solo.

```typescript
export class Subscription {
  #trialDays: number;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialDays: number,
  ) {
    this.#trialDays = trialDays;
  }

  get trialDays(): number {
    return this.#trialDays;
  }

  set trialDays(days: number) {
    this.#trialDays = days;
  }

  // trialEndsAt and isInTrial unchanged
}
```

La extensión es un hecho distinto de la duración de prueba del plan. Así que el diseño que resulta es: el plan es dueño de la duración base de la prueba, y la suscripción es dueña de una extensión opcional. Vas a mover el valor base e introducir la extensión como un campo aparte, lo que mantiene esto como un cambio que conserva el comportamiento.

**Paso 2: crea el campo en el destino.**

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
    readonly trialDays: number,
  ) {}
}
```

El compilador lista cada lugar donde se construye un `Plan`. Rellena los valores a partir de la tabla de registro.

**Paso 3: verifica que los valores coincidan.** Antes de cambiar las lecturas, añade una aserción temporal en el constructor de `Subscription` y ejecútala contra la suite de pruebas y una exportación de datos de producción.

```typescript
if (trialDays !== plan.trialDays) {
  logger.warn("trial length differs from plan", { subscriptionId: id, trialDays, planTrialDays: plan.trialDays });
}
```

Esto marca dos tipos de filas: suscripciones con extensiones de soporte (esperadas) y un puñado de suscripciones heredadas creadas antes de que la prueba del plan inicial cambiara de 30 días a 14. Esas filas heredadas son la razón por la que esto es una decisión de criterio y no un paso mecánico. El equipo decide registrar su diferencia como una extensión durante la migración de datos, para que su comportamiento no cambie.

**Paso 4: cambia los accesores al destino.**

```typescript
export class Subscription {
  #trialExtensionDays = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialExtensionDays = 0,
  ) {
    this.#trialExtensionDays = trialExtensionDays;
  }

  get trialDays(): number {
    return this.plan.trialDays + this.#trialExtensionDays;
  }

  extendTrial(days: number): void {
    if (days <= 0) throw new RangeError("Extension must be positive");
    this.#trialExtensionDays += days;
  }

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}
```

**Paso 5: quita el campo antiguo y la tabla de búsqueda.** El flujo de registro se simplifica:

```typescript
const team = new Plan("team", "Team", 4_900, 30);

const subscription = new Subscription(crypto.randomUUID(), "cus_8812", team, new Date("2026-06-01T00:00:00Z"));
subscription.extendTrial(7); // support grants a week
console.log(subscription.trialEndsAt.toISOString()); // 2026-07-08T00:00:00.000Z
```

En la base de datos, esto fue una migración de expandir y contraer: añadir `plans.trial_days` y `subscriptions.trial_extension_days`, rellenar las dos a partir del antiguo `subscriptions.trial_days`, cambiar la aplicación a los accesores nuevos y borrar la columna antigua una versión después.

Fíjate en que el setter genérico desapareció. Mover el campo dejó ver que «fijar la duración de prueba» nunca fue una operación real; «extender la prueba» sí lo era. Es un efecto secundario común: cuando los datos encuentran su hogar correcto, las operaciones sobre ellos reciben nombres más claros.

## Cuándo usarlo

- **Cuando un campo siempre se usa junto con los datos de otro objeto.** Muévelo junto a los datos con los que viaja.
- **Cuando cambiar un valor obliga a actualizar copias en otros sitios.** Guárdalo una vez, en el dueño, y deja que los demás lo lean a través de una referencia.
- **Cuando aplicar [Mover función](../mover-función/) dejó una función que vuelve a por datos.** Mueve también los datos, para que el hogar nuevo de la función sea autosuficiente.
- **Cuando estás dividiendo una clase.** [Extraer clase](../extraer-clase/) es una secuencia de pasos de Mover campo y Mover función.
- **Cuando los valores duplicados entre instancias en realidad son una propiedad compartida.** Muévelos al objeto compartido, después de demostrar que todas las instancias coinciden.

## Cuándo no usarlo

- **Cuando la copia es intencional.** Una línea de pedido guarda el precio en el momento de la compra justo para que los cambios posteriores al catálogo no reescriban la historia. Eso es una instantánea, no un campo mal ubicado. Moverlo al producto sería un bug.
- **Cuando el campo es parte de un formato de transmisión o de una API pública.** Los consumidores externos dependen de su ubicación. Conserva el campo antiguo como una vista calculada y obsoleta, o versiona la API.
- **Cuando las instancias no coinciden y no has decidido qué significa eso.** Mover un valor por instancia a un objeto compartido cambia el comportamiento de cada instancia que difiere. Resuelve primero las diferencias.
- **Cuando el origen no tiene un camino fiable al destino.** Si llegar al hogar nuevo requiere una consulta a la base de datos o una larga cadena de objetos (ver [Cadenas de mensajes](../cadenas-de-mensajes/)), el movimiento puede costar más en acoplamiento de lo que ahorra.
- **Cuando no puedes encapsular primero el campo.** Un campo que se lee directamente desde docenas de módulos, o desde datos serializados que no controlas, no es seguro de mover hasta que el acceso pase por accesores.

## Patrones relacionados

- [Mover función](../mover-función/): el movimiento compañero para el comportamiento; los campos y las funciones que los usan a menudo se mueven en pareja.
- [Encapsular variable](../encapsular-variable/): el primer paso obligatorio que hace pasar todo el acceso por accesores.
- [Encapsular registro](../encapsular-registro/): el mismo primer paso para registros simples y objetos literales.
- [Extraer clase](../extraer-clase/): mueve varios campos y funciones a una clase nueva de una vez.
- [Introducir aserción](../introducir-aserción/): demuestra que los valores coinciden antes de mover un campo a un objeto compartido.
- [Grupos de datos](../grupos-de-datos/): los campos que siempre viajan juntos son una pista de que uno de ellos está en el lugar equivocado.
- [Cirugía de escopeta](../cirugía-de-escopeta/): los datos duplicados que tienen que cambiar en muchos lugares son una de sus causas.
- [Expandir y contraer](../expandir-y-contraer/): la técnica de despliegue para mover un campo persistente sin tiempo fuera de servicio.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Move Field aparece en el capítulo sobre mover características, incluido el caso de mover un campo a un objeto compartido. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Move Field», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/moveField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Move Field.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. La fuente de la observación de que las estructuras de datos, más que el código, revelan un diseño.
- Scott W. Ambler y Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006. «Move Column» y las técnicas de periodo de transición para cambiar esquemas con seguridad.
- Danilo Sato, «ParallelChange», martinfowler.com, 2014. La secuencia de expandir, migrar y contraer para cambiar una interfaz por pasos. <https://martinfowler.com/bliki/ParallelChange.html>
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. El principio Information Expert para decidir qué objeto es dueño de qué datos.
- Alexander Shvets, «Move Field», Refactoring.Guru. <https://refactoring.guru/move-field>
- Wikipedia, «Database normalization». La visión relacional de guardar cada hecho una sola vez. <https://en.wikipedia.org/wiki/Database_normalization>
