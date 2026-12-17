---
title: Encapsular registro
slug: encapsular-registro
category: refactorings
kind: refactoring
summary: Reemplaza un registro simple y mutable que muchas partes del código leen y escriben directamente con una clase que controla el acceso a sus datos.
aliases:
  - Reemplazar registro con clase de datos
  - Encapsulate Record
  - Replace Record with Data Class
tags:
  - refactoring
  - encapsulation
  - mutable-data
  - classes
related:
  - encapsular-variable
  - encapsular-colección
  - datos-mutables
  - datos-globales
  - clase-de-datos
  - eliminar-método-de-asignación
  - ocultamiento-de-información
  - objeto-de-transferencia-de-datos
---
# Encapsular registro

## Resumen

Encapsular registro reemplaza un registro simple, un literal de objeto o un mapa hash con campos con nombre, con una clase que es dueña de los datos y los expone mediante accesores y métodos que revelan la intención. El código que antes escribía `account.seats = 12` ahora llama a `account.addSeats(2)`, y la clase decide qué se permite. La refactorización convierte una bolsa de datos sin forma en un lugar donde pueden vivir las reglas y donde se pueden vigilar los cambios. En la primera edición de *Refactoring* de Martin Fowler se llamaba Replace Record with Data Class (reemplazar registro con clase de datos); la segunda edición la movió al capítulo sobre [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Motivación

Los [registros](https://en.wikipedia.org/wiki/Record_(computer_science)) son la forma más natural de guardar datos relacionados en casi cualquier lenguaje. En TypeScript están en todas partes: JSON analizado, filas de base de datos, objetos de configuración, estado al estilo Redux. Para datos que se crean una vez y se leen, los registros simples están bien. El problema empieza cuando un registro es mutable y se comparte mucho.

Un registro simple les impone dos cosas a sus usuarios que un objeto no:

- **Expone cómo se guardan los datos.** Si un registro de suscripción guarda `plan` y `seats`, cada cliente lo sabe, y cada cliente que necesita el precio mensual lo calcula a partir de esos campos. Cambia el almacenamiento (digamos, guarda el precio por asiento en lugar de un nombre de plan) y cada cliente se rompe. Un objeto puede ofrecer `monthlyPriceCents` sin decir si está guardado o calculado. Bertrand Meyer llamó a esto el [principio de acceso uniforme](https://martinfowler.com/bliki/UniformAccessPrinciple.html).
- **Permite cualquier cambio desde cualquier lugar.** Cuando diez módulos pueden escribir `seats` directamente, nadie puede imponer que «los asientos no pueden bajar del número de usuarios activos», y cuando el valor está mal, nadie puede saber qué módulo lo escribió. Ese es el olor [Datos mutables](../datos-mutables/) y, cuando el registro vive en una variable a nivel de módulo, también el olor [Datos globales](../datos-globales/).

La preferencia de Fowler, en la segunda edición, es usar objetos para los datos mutables y registros solo para los datos inmutables o locales. Un objeto puede esconder qué se guarda, puede validar las actualizaciones y te da un solo lugar para poner un breakpoint o añadir logs cuando necesitas averiguar quién cambió un valor.

Encapsular registro está muy relacionada con [Encapsular variable](../encapsular-variable/), que solo envuelve el acceso a una variable detrás de funciones. Encapsular registro va más allá y pone los datos mismos dentro de un objeto. También difiere de [Encapsular colección](../encapsular-colección/), que gestiona el problema especial de los campos de colecciones, donde devolver la colección les deja a los llamadores cambiarla a espaldas de su dueño. A menudo aplicas las tres juntas: encapsula la variable, después el registro que guarda y después cualquier colección dentro de él.

Encapsular un registro no significa que cada registro de tu sistema deba ser una clase. Los datos que cruzan una frontera, como un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/), una respuesta de API o un mensaje en una cola, funcionan mejor como una forma simple y serializable. La refactorización es para los registros que la aplicación conserva y cambia.

## Mecánica

1. **Aplica [Encapsular variable](../encapsular-variable/) a la variable que guarda el registro.** Ponles a las funciones que lo leen y lo actualizan nombres fáciles de buscar (`getRawSubscription`), porque las vas a quitar al final.
2. **Reemplaza el contenido de la variable con una clase simple que envuelva el registro.** Dale a la clase un accesor temporal que devuelva los datos crudos, y haz que las funciones de encapsulamiento lo usen, para que cada cliente existente siga funcionando.
3. **Ejecuta las pruebas.**
4. **Proporciona funciones nuevas que devuelvan el objeto en lugar del registro crudo.**
5. **Mueve cada cliente del registro crudo al objeto**, uno a la vez. Donde un cliente lee o escribe un campo, añade a la clase un accesor o un método que revele la intención. Ejecuta las pruebas después de cada cliente.
6. **Quita el accesor de datos crudos y las funciones crudas fáciles de buscar** en cuanto ningún cliente las use.
7. **Ejecuta las pruebas.**
8. **Aplica de forma recursiva si los campos son a su vez estructuras.** Aplica Encapsular registro a los registros anidados y [Encapsular colección](../encapsular-colección/) a los arrays y mapas.

Para una estructura anidada grande, como un documento JSON muy anidado que se usa en todo el código, Fowler sugiere centrarse primero en las actualizaciones. Envuelve todo el documento en una clase, dale métodos para cada tipo de actualización y haz pasar cada escritura por ellos. Para las lecturas, puedes devolver una copia profunda o una vista de solo lectura hasta que los clientes se hayan movido a accesores adecuados. Las actualizaciones son donde está el riesgo.

## Ejemplo

Un servicio de facturación de software como servicio (SaaS) guarda la suscripción del cliente actual en una variable a nivel de módulo cargada desde la base de datos. Varios módulos la leen y la cambian directamente.

```typescript
export interface SubscriptionData {
  customerId: string;
  plan: "starter" | "team" | "enterprise";
  seats: number;
  billingEmail: string;
}

declare function loadSubscription(): Promise<SubscriptionData>;

export let subscription: SubscriptionData = await loadSubscription();

// seats-controller.ts
subscription.seats += requestedSeats;

// downgrade-job.ts
if (activeUsers < subscription.seats) subscription.seats = activeUsers;

// invoice.ts
const PRICE_PER_SEAT = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
const monthlyCents = subscription.seats * PRICE_PER_SEAT[subscription.plan];

// settings-form.ts
subscription.billingEmail = form.email; // no validation
```

Cualquiera puede fijar `seats` en cero o en un número negativo, el cálculo del precio existe solo en `invoice.ts`, y la regla del trabajo de downgrade sobre los usuarios activos no se impone en ningún otro sitio.

**Paso 1: encapsula la variable.** Los nombres fáciles de buscar marcan el código que vas a quitar después.

```typescript
let subscription: SubscriptionData = await loadSubscription();

export function getRawSubscription(): SubscriptionData {
  return subscription;
}
```

**Paso 2: envuelve el registro en una clase**, con un accesor crudo temporal para que cada cliente siga funcionando.

```typescript
export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    this.#data = { ...data };
  }

  get rawData(): SubscriptionData {
    return this.#data; // temporary: removed in step 6
  }
}

let subscription = new Subscription(await loadSubscription());

export function getRawSubscription(): SubscriptionData {
  return subscription.rawData;
}

export function getSubscription(): Subscription {
  return subscription;
}
```

**Pasos 4 a 7: mueve los clientes al objeto y después quita el acceso crudo.** Cada cliente recibe un accesor o un método que dice lo que quiere. La clase reúne las reglas que estaban dispersas entre los clientes.

```typescript
const PRICE_PER_SEAT_CENTS = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
type Plan = keyof typeof PRICE_PER_SEAT_CENTS;

export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    if (!Number.isInteger(data.seats) || data.seats < 1) throw new RangeError("A subscription needs at least one seat");
    this.#data = { ...data };
  }

  get customerId(): string {
    return this.#data.customerId;
  }
  get plan(): Plan {
    return this.#data.plan;
  }
  get seats(): number {
    return this.#data.seats;
  }
  get billingEmail(): string {
    return this.#data.billingEmail;
  }
  set billingEmail(email: string) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Invalid billing email: ${email}`);
    this.#data.billingEmail = email;
  }

  get monthlyPriceCents(): number {
    return this.#data.seats * PRICE_PER_SEAT_CENTS[this.#data.plan];
  }

  addSeats(count: number): void {
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Cannot add ${count} seats`);
    this.#data.seats += count;
  }

  shrinkToActiveUsers(activeUsers: number): void {
    this.#data.seats = Math.max(activeUsers, 1);
  }

  changePlan(plan: Plan): void {
    this.#data.plan = plan;
  }

  toJSON(): SubscriptionData {
    return { ...this.#data };
  }
}
```

Los clientes ahora dicen lo que quieren decir:

```typescript
const sub = getSubscription();

sub.addSeats(requestedSeats); // seats-controller.ts
if (activeUsers < sub.seats) sub.shrinkToActiveUsers(activeUsers); // downgrade-job.ts
const monthlyCents = sub.monthlyPriceCents; // invoice.ts
sub.billingEmail = form.email; // settings-form.ts, now validated

await saveSubscription(sub.toJSON());
```

Vale la pena señalar algunas decisiones de este ejemplo. El constructor copia el registro que llega, así que el cargador no puede conservar una referencia y mutarlo a espaldas de la clase. `monthlyPriceCents` es un getter calculado: los clientes no pueden saber si está guardado, así que después podrías guardarlo en caché o guardar un precio negociado sin tocarlos. `billingEmail` conserva un setter porque una asignación simple con validación es todo lo que necesita ese campo; `seats` no, porque cada cambio en los asientos tiene un significado de negocio y merece un método con nombre. Y `toJSON` devuelve una copia, así que el código de persistencia obtiene datos simples sin ganar acceso de escritura a los detalles internos del objeto.

## Cuándo usarlo

- **Cuando un registro mutable se comparte entre varios módulos.** Cuantos más lugares pueden escribirlo, más ganas con un solo dueño.
- **Cuando necesitas imponer reglas a las actualizaciones.** Los valores mínimos, los formatos válidos o «este campo solo puede cambiar junto con ese otro» necesitan un guardián.
- **Cuando los clientes calculan valores derivados a partir de los campos crudos.** Mover la derivación al objeto esconde si está guardada o calculada.
- **Cuando persigues un bug sobre quién cambió un valor.** Hacer pasar las escrituras por métodos te da un solo lugar para registrar, verificar o poner un breakpoint.
- **Antes de cambiar cómo se guardan los datos.** Encapsula primero, y el cambio de almacenamiento solo toca la clase.

## Cuándo no usarlo

- **Cuando el registro es inmutable.** Un registro congelado o de solo lectura que nadie actualiza no tiene nada que proteger. Bastan los tipos de solo lectura y unas cuantas funciones.
- **Cuando el registro es una forma de frontera.** Los cuerpos de solicitudes y respuestas de API, las filas de base de datos en camino a un mapeador y los mensajes en una cola deberían quedarse simples y serializables. Encapsula el objeto de dominio al que se mapean, no el formato de transmisión.
- **Cuando el registro es local a una función o un módulo.** Si un módulo pequeño lo crea, lo cambia y lo descarta, una clase añade ceremonia sin añadir control.
- **Cuando solo añadirías un getter y un setter para cada campo.** Eso cambia la sintaxis sin cambiar quién puede hacer qué. Creaste una [Clase de datos](../clase-de-datos/). O sigues adelante añadiendo métodos con significado y quitando setters con [Eliminar método de asignación](../eliminar-método-de-asignación/), o lo reconsideras.
- **Cuando el framework es dueño de los datos.** El estado que gestiona un store reactivo o un mapeador objeto-relacional a menudo tiene sus propias reglas para las actualizaciones. Envolverlo en una clase puede pelear con el seguimiento de cambios del framework.

## Patrones relacionados

- [Encapsular variable](../encapsular-variable/): el primer paso; controla el acceso a la variable antes de envolver el registro mismo.
- [Encapsular colección](../encapsular-colección/): la continuación para los campos de colecciones dentro del registro, que necesitan su propia protección.
- [Datos mutables](../datos-mutables/): el olor que esta refactorización atiende más directamente.
- [Datos globales](../datos-globales/): un registro muy compartido en una variable a nivel de módulo son datos globales; encapsularlo es el primer paso para domarlo.
- [Clase de datos](../clase-de-datos/): el olor que obtienes si te detienes después de añadir accesores; mueve comportamiento dentro para terminar el trabajo.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): quita los setters que la clase nueva no necesita exponer.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio detrás de esconder si un valor está guardado o calculado.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): el caso donde un registro simple es el diseño correcto, en las fronteras del sistema.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», abre con Encapsulate Record, incluido el tratamiento de los registros anidados. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Encapsulate Record», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/encapsulateRecord.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Replace Record with Data Class.
- Martin Fowler, «UniformAccessPrinciple», martinfowler.com. Por qué los clientes no deberían necesitar saber si un valor está guardado o calculado. <https://martinfowler.com/bliki/UniformAccessPrinciple.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. La fuente del principio de acceso uniforme.
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. El artículo fundacional sobre el ocultamiento de información. <https://doi.org/10.1145/361598.361623>
- Manual de TypeScript, «Classes», que cubre los accesores y los campos privados de ECMAScript. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, «Private elements». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
