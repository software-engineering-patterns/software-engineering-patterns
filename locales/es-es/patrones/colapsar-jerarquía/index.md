---
title: Colapsar jerarquía
slug: colapsar-jerarquía
category: refactorings
kind: refactoring
summary: Fusiona una subclase con su superclase, o la superclase con la subclase, cuando las dos se han vuelto tan parecidas que mantenerlas separadas solo añade indirección.
aliases:
  - Collapse Hierarchy
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - eliminar-subclase
  - extraer-superclase
  - integrar-clase
  - subir-método
  - bajar-método
  - elemento-perezoso
  - generalidad-especulativa
  - problema-del-yoyó
---
# Colapsar jerarquía

## Resumen

Colapsar jerarquía fusiona una clase padre y una clase hija en una sola clase cuando ya no son lo bastante distintas para merecer dos. Eliges cuál conservar, mueves a ella cada campo y método de la otra con las refactorizaciones de subir o bajar, apuntas todas las referencias a la sobreviviente y borras la clase vacía. Aparece en el capítulo 12 de la segunda edición de *Refactoring* de Martin Fowler, y es una de las formas de saldar un [Elemento perezoso](../elemento-perezoso/) o una [Generalidad especulativa](../generalidad-especulativa/) en una jerarquía de [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)).

## Motivación

Las jerarquías se desvían. Se extrajo una superclase porque se planificaban dos subclases; una se borró. Una subclase alguna vez sobrescribía cinco métodos; cuatro de esos comportamientos se subieron cuando resultaron ser universales. Un framework exigía una clase base; el framework se quitó y la clase base se quedó. En cada caso terminas con dos clases donde bastaría una, y cada persona que lee paga por la separación:

- Para entender un objeto, tiene que leer dos archivos y averiguar qué métodos vienen de dónde.
- Se pregunta si existen otras subclases, o si se esperan, y busca para averiguarlo.
- Ve `extends` y supone una intención de diseño («hay varios tipos de esto») que ya no es cierta.
- Las pruebas se escriben para los dos niveles, o para ninguno porque nadie está seguro de cuál es dueño del comportamiento.

Cuando una clase y su padre ya no son distintos, el consejo de Fowler es simple: fusiónalos. La prueba no es «¿esta jerarquía es perfecta?» sino «¿la separación todavía le dice a quien lee algo cierto?».

**Colapsar jerarquía frente a Eliminar subclase.** Es fácil confundirlas, y la elección importa. [Eliminar subclase](../eliminar-subclase/) se aplica cuando hay varias subclases cuya diferencia restante son datos: reemplazas las subclases con un campo para que la diferencia sobreviva como un valor. Colapsar jerarquía se aplica cuando la diferencia misma desapareció: no hay nada que registrar en un campo, así que simplemente fusionas. Si terminarías con un campo que tiene un solo valor posible, lo que querías era Colapsar jerarquía.

**Colapsar jerarquía frente a Integrar clase.** [Integrar clase](../integrar-clase/) es la misma idea para la composición: un objeto delegado que hace demasiado poco se reintegra en su dueño. Colapsar jerarquía es la versión para la herencia.

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Prueba después de cada paso.

1. **Elige qué clase quitar.** Normalmente la sobreviviente es la que tiene el nombre que mejor describe la clase fusionada, que suele ser la que los llamadores ya usan. Si el código de fuera instancia la subclase, conservar el nombre de la subclase y quitar el padre puede ser menos disruptivo; si el código se refiere al padre como tipo en muchos lugares, conserva el padre.
2. **Mueve todo a la sobreviviente.** Usa [Subir campo](../subir-campo/) y [Subir método](../subir-método/) si la que se va es la subclase, o [Bajar campo](../bajar-campo/) y [Bajar método](../bajar-método/) si la que se va es la superclase. Donde un método de la subclase sobrescribe un método del padre, normalmente gana la versión de la subclase; asegúrate de que nada siga dependiendo del comportamiento antiguo del padre.
3. **Ajusta todas las referencias a la clase que vas a quitar** para que usen la sobreviviente: anotaciones de tipo, expresiones `new`, comprobaciones `instanceof`, imports, registros de inyección de dependencias y configuración de serialización o de mapeo indexada por el nombre de la clase.
4. **Borra la clase vacía.**
5. **Prueba.**

Si otras subclases todavía extienden la clase que vas a quitar, detente. No tienes una jerarquía de dos clases que colapsar; tienes un padre con varias hijas, y el movimiento correcto probablemente es [Eliminar subclase](../eliminar-subclase/) o no hacer nada.

## Ejemplo

Un servicio de suscripciones empezó con una clase base genérica porque el equipo esperaba varios modelos de cobro. Solo el cobro mensual llegó a producción.

```typescript
// subscription.ts
export abstract class Subscription {
  protected status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    protected nextRenewal: Date,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  abstract renew(today: Date): void;
  abstract priceCents(): number;
}

// monthly-subscription.ts
import { Subscription } from "./subscription.js";

export class MonthlySubscription extends Subscription {
  constructor(
    id: string,
    customerId: string,
    planCode: string,
    nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {
    super(id, customerId, planCode, nextRenewal);
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}

// checkout.ts
const sub = new MonthlySubscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
```

Hay una sola subclase, y desde entonces el negocio decidió que los planes anuales serán planes mensuales cobrados doce a la vez mediante el sistema de facturación, no un nuevo tipo de suscripción. La clase base abstracta ahora les cuenta a quienes leen una historia que no es cierta.

**Paso 1: elige la sobreviviente.** Los llamadores construyen `MonthlySubscription`, pero las anotaciones de tipo en todo el código dicen `Subscription`, y «suscripción» es como la llama el negocio. Conserva `Subscription`; quita `MonthlySubscription`.

**Paso 2: sube todo.** El parámetro del constructor, el campo y los dos métodos concretos se mueven al padre. Las declaraciones `abstract` desaparecen porque los cuerpos ahora están ahí, y la clase ya no es abstracta.

```typescript
// subscription.ts
export class Subscription {
  private status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    private nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  get renewsOn(): Date {
    return new Date(this.nextRenewal);
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}
```

Fíjate en las pequeñas limpiezas que salen solas. `protected` pasa a ser `private`, porque ya no quedan subclases con quienes compartir. Se añadió un getter `renewsOn` porque una prueba antes se metía en la subclase para revisar la fecha; la clase fusionada lo puede exponer de forma honesta.

**Pasos 3 a 5: actualiza las referencias y borra el archivo.**

```typescript
// checkout.ts
import { Subscription } from "./subscription.js";

const sub = new Subscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
sub.renew(new Date("2026-06-01"));
console.log(sub.renewsOn.toISOString().slice(0, 10)); // 2026-07-01
console.log(sub.priceCents()); // 1900
```

Una búsqueda en todo el proyecto de `MonthlySubscription` ahora no debería devolver nada, incluidos los archivos de configuración, los metadatos de mapeo de la base de datos y el código de logs o de analítica que registra nombres de clases. El compilador de TypeScript encuentra las referencias en el código; no encuentra una cadena `"MonthlySubscription"` en un mapeo JSON.

Si después sí llega un segundo modelo de cobro, está bien. Puedes volver a aplicar [Extraer superclase](../extraer-superclase/), esta vez con dos ejemplos reales a partir de los cuales generalizar en lugar de uno imaginado. Las jerarquías extraídas de duplicación concreta tienden a ser mejores que las jerarquías diseñadas por adelantado.

## Cuándo usarlo

- **Cuando una superclase tiene exactamente una subclase y no hay planes de más.** La abstracción no está abstrayendo nada.
- **Cuando una subclase no añade nada, o casi nada.** Con el tiempo sus sobrescrituras se subieron o se borraron, y lo que queda es un nombre.
- **Cuando se quitó un framework o una biblioteca que exigía la clase base.** La clase base es un fósil de esa dependencia.
- **Cuando quienes leen se pierden una y otra vez entre dos niveles.** Si la gente abre rutinariamente el padre para entender a la hija y viceversa, una sola clase es más fácil de tener en la cabeza.
- **Después de que otras refactorizaciones dejan vacío un nivel.** Subir método y Bajar método a menudo dejan hueca una clase; colápsala mientras el contexto está fresco.

## Cuándo no usarlo

- **Cuando existen otras subclases.** Colapsar un padre en una de varias hijas rompe a las demás. Considera [Eliminar subclase](../eliminar-subclase/) o deja la jerarquía en paz.
- **Cuando la diferencia que queda son datos reales.** Si la subclase todavía significa «este es el tipo exprés», colapsar pierde esa información. Usa [Eliminar subclase](../eliminar-subclase/), que conserva la diferencia como un campo.
- **Cuando la superclase es un punto de extensión publicado.** Si una biblioteca expone una clase abstracta para que los usuarios la extiendan, que tu código tenga una subclase no significa que el mundo tenga una. Quitarla rompe a los consumidores.
- **Cuando la clase base existe para las pruebas o los mocks.** Algunos códigos usan una clase abstracta como interfaz para los dobles de prueba. En TypeScript, prefiere una `interface` para ese papel, y después colapsa las clases concretas.
- **Cuando una segunda subclase de verdad es inminente.** Si el segundo tipo está programado para el próximo sprint, y no para «algún día», colapsar ahora solo para volver a extraer la próxima semana es trabajo inútil.

## Refactorización inversa

No hay una sola inversa en el catálogo de Fowler. [Extraer superclase](../extraer-superclase/) recrea un padre a partir de clases existentes, y las refactorizaciones de bajar o [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) recrean una subclase cuando vuelve el comportamiento específico de un tipo.

## Patrones relacionados

- [Eliminar subclase](../eliminar-subclase/): úsala cuando las subclases todavía difieren, pero solo en datos; Colapsar jerarquía es para cuando ya no difieren en absoluto.
- [Extraer superclase](../extraer-superclase/): el movimiento que a menudo creó la jerarquía, y al que hay que recurrir si se vuelve a necesitar.
- [Integrar clase](../integrar-clase/): el análogo para la composición, que vuelve a integrar en su dueño un delegado demasiado pequeño.
- [Subir método](../subir-método/) y [Bajar método](../bajar-método/): los movimientos individuales que vacían una clase en la otra.
- [Elemento perezoso](../elemento-perezoso/): el olor de una clase que ya no se paga a sí misma.
- [Generalidad especulativa](../generalidad-especulativa/): el olor detrás de las clases base construidas para tipos que nunca llegaron.
- [Problema del yoyó](../problema-del-yoyó/): el coste de lectura de las jerarquías profundas o innecesarias que colapsar reduce.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», incluye Collapse Hierarchy. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Collapse Hierarchy», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/collapseHierarchy.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Argumenta a favor de refactorizar para alejarse de los patrones y las abstracciones que ya no se necesitan.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. Su énfasis en la simplicidad y en no construir para futuros imaginados motiva quitar la abstracción que no se usa.
- Manual de TypeScript, «Classes», para los miembros `abstract`, `protected` y `private`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Yo-yo problem». <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
