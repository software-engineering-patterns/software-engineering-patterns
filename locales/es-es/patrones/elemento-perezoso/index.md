---
title: Elemento perezoso
slug: elemento-perezoso
category: code-smells
kind: code-smell
summary: Una función, clase o nivel de una jerarquía que hace demasiado poco para justificar el nombre, el archivo y la indirección que añade.
aliases:
  - Clase perezosa
  - Lazy Element
  - Lazy Class
tags:
  - refactoring
  - simplicity
  - dispensables
  - indirection
related:
  - integrar-función
  - integrar-clase
  - colapsar-jerarquía
  - generalidad-especulativa
  - intermediario-innecesario
  - código-muerto
  - mantenlo-simple
  - indirección
---
# Elemento perezoso

## Resumen

Un elemento perezoso es un elemento del programa (una función, una clase, un módulo o un nivel de una jerarquía de herencia) que ya no justifica su peso. Su cuerpo es más o menos tan simple como su nombre, así que le añade un salto a quien lee sin añadir significado. Martin Fowler y Kent Beck incluyeron este olor como «Lazy Class» (clase perezosa) en la primera edición de *Refactoring* (1999); la segunda edición (2018) lo amplió a «Lazy Element» porque las funciones y las jerarquías también pueden ser perezosas. La cura suele ser integrar el elemento en sus llamadores y borrarlo.

## Síntomas

- Una clase con un método corto y sin estado propio, o con un estado que solo vuelve a leer ese mismo método.
- Una función cuyo cuerpo es una sola expresión que se lee tan claro como su nombre: `getZone(order)` que devuelve `order.zone`.
- Una clase base abstracta con exactamente una subclase, donde la base no añade comportamiento y la subclase sobrescribe todo.
- Un archivo o un módulo que contiene un solo export trivial y se importa en un solo lugar.
- Abres la definición para entender una llamada, y descubres que el punto de llamada habría sido más claro con el cuerpo escrito en línea.
- Comentarios en la revisión de código como «¿por qué esto es su propia clase?» que nadie puede contestar.

Fíjate en lo que *no* es un síntoma: ser pequeño. Una función de dos líneas llamada `isEligibleForFreeShipping` que envuelve una condición compuesta está haciendo trabajo real, porque su nombre explica una intención que el cuerpo no dice. Fowler es un firme defensor de las funciones diminutas; la prueba es si el nombre dice más que el cuerpo, no cuántas líneas hay.

## Por qué perjudica

**Cada elemento cuesta atención.** Cada clase o función es algo que quien lee tiene que encontrar, abrir, entender y recordar. Cuando carga significado, ese coste compra [abstracción](https://en.wikipedia.org/wiki/Abstraction_(computer_science)). Cuando no carga nada, el coste es pura sobrecarga. El aforismo que a menudo se llama el [teorema fundamental de la ingeniería de software](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering) dice que cualquier problema se puede resolver con otro nivel de [Indirección](../indirección/), y su corolario habitual advierte que demasiados niveles se convierten en un problema por sí mismos.

**Sugiere un diseño que no existe.** Una clase `ZoneRateLookup` implica que hay algo interesante en buscar tarifas: caché, una fuente remota, versiones. Quienes leen van a buscar esa complejidad y pierden tiempo cuando no existe. Peor aún, pueden empezar a añadirle cosas a la clase porque su existencia implica que ahí pertenece esa lógica.

**Dispersa la lógica simple.** Tres elementos perezosos repartidos en tres archivos convierten un cálculo de diez líneas en una búsqueda del tesoro. John Ousterhout los llama «módulos superficiales»: su interfaz es casi tan compleja como su implementación, así que no esconden nada.

**Ralentiza el cambio.** Cada elemento extra es otro lugar que actualizar cuando cambia la forma de los datos, otro constructor que conectar, otro mock en una prueba.

## Causas

- **Encogimiento después de refactorizar.** La clase alguna vez hizo mucho; el comportamiento se movió a otro sitio y quedó el cascarón. Esta es la causa más común, y una inocente.
- **Un crecimiento planificado que nunca ocurrió.** Alguien creó el elemento esperando que creciera. Cuando el crecimiento se anticipó de forma explícita, el olor se solapa con la [Generalidad especulativa](../generalidad-especulativa/).
- **Seguir reglas.** «Cada concepto tiene su propia clase» o «cada función debe tener menos de cinco líneas», aplicadas sin criterio.
- **Ceremonia del framework.** Una plantilla en capas insiste en un servicio, un manager y un helper para cada entidad, aunque uno de ellos no tenga nada que hacer.
- **Miedo a borrar.** Quitar una clase parece más arriesgado que dejarla, así que los elementos perezosos se acumulan.

## Ejemplo

Un módulo de envíos calcula el coste de enviar un pedido y le avisa al cliente. Con el tiempo, su lógica se simplificó, pero su estructura no.

```typescript
interface Order {
  id: string;
  customerEmail: string;
  weightGrams: number;
  destinationZone: "domestic" | "international";
}

interface Mailer {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

const ZONE_RATES_CENTS_PER_KG = { domestic: 450, international: 1_800 } as const;

// Once fetched rates from a carrier API; now just reads a constant.
class ZoneRateLookup {
  rateFor(zone: Order["destinationZone"]): number {
    return ZONE_RATES_CENTS_PER_KG[zone];
  }
}

function getZone(order: Order): Order["destinationZone"] {
  return order.destinationZone;
}

class ShippingCostCalculator {
  private readonly rates = new ZoneRateLookup();

  calculate(order: Order): number {
    return Math.ceil(order.weightGrams / 1000) * this.rates.rateFor(getZone(order));
  }
}

abstract class BaseNotifier {
  protected formatSubject(subject: string): string {
    return subject;
  }
  abstract send(to: string, subject: string, body: string): Promise<void>;
}

class EmailNotifier extends BaseNotifier {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject: this.formatSubject(subject), text: body });
  }
}
```

Aquí hay cuatro elementos perezosos. `ZoneRateLookup` envuelve una búsqueda en un objeto. `getZone` envuelve la lectura de una propiedad. `ShippingCostCalculator` es una clase sin ningún estado que valga la pena tener, que guarda un solo cálculo. `BaseNotifier` tiene una sola subclase y su único método concreto devuelve su argumento sin cambios.

Aplicar [Integrar clase](../integrar-clase/), [Integrar función](../integrar-función/) y [Colapsar jerarquía](../colapsar-jerarquía/) deja la lógica en un solo lugar legible. Se introduce de forma deliberada una función nueva, porque su nombre dice algo que la aritmética no:

```typescript
const billableKilograms = (weightGrams: number): number => Math.ceil(weightGrams / 1000);

export function shippingCostCents(order: Order): number {
  return billableKilograms(order.weightGrams) * ZONE_RATES_CENTS_PER_KG[order.destinationZone];
}

export class EmailNotifier {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject, text: body });
  }
}
```

Y el uso, que se simplificó como efecto secundario, porque los llamadores ya no construyen un objeto calculador:

```typescript
export async function confirmShipment(order: Order, notifier: Pick<EmailNotifier, "send">): Promise<void> {
  const cost = shippingCostCents(order);
  await notifier.send(
    order.customerEmail,
    `Order ${order.id} has shipped`,
    `Shipping charged: $${(cost / 100).toFixed(2)}`,
  );
}
```

El tipo de parámetro `Pick<EmailNotifier, "send">` significa que las pruebas pueden pasar cualquier objeto con un método `send` que coincida. En TypeScript, el [tipado estructural](https://en.wikipedia.org/wiki/Structural_type_system) hace innecesaria una clase base para la sustitución, que es una razón por la que las jerarquías de una sola subclase son tan a menudo perezosas en este lenguaje.

## Refactorizaciones que ayudan

- [Integrar función](../integrar-función/): reemplaza las llamadas a una función cuyo cuerpo es tan claro como su nombre, y después bórrala.
- [Integrar clase](../integrar-clase/): mueve las características de una clase que hace demasiado poco a la clase que la usa, y después bórrala. Esta es la inversa de [Extraer clase](../extraer-clase/).
- [Colapsar jerarquía](../colapsar-jerarquía/): fusiona una superclase y una subclase que ya no son lo bastante distintas para estar separadas.
- [Eliminar código muerto](../eliminar-código-muerto/): cuando integrar muestra que el elemento no se usaba para nada, bórralo de una vez.
- [Eliminar intermediario](../eliminar-intermediario/): cuando el elemento es perezoso porque solo reenvía llamadas a otro objeto.

## Cuándo usarlo

Tolerar un elemento perezoso es razonable cuando:

- Es una interfaz publicada (una API exportada de una biblioteca, un contrato de plugins, una frontera de módulo de la que depende otro equipo) y quitarlo rompería a los consumidores sin ninguna ganancia para ellos.
- Es una costura que usas de forma activa: un envoltorio pequeño alrededor del reloj, del sistema de archivos o de un SDK de terceros que permite que las pruebas sustituyan un falso.
- Nombra un concepto del dominio del que habla el equipo, y la implementación es simple hoy pero el nombre es parte del [lenguaje ubicuo](https://martinfowler.com/bliki/UbiquitousLanguage.html).
- Aísla una dependencia que esperas reemplazar pronto por una razón concreta y programada, no hipotética.
- El elemento es de verdad pequeño pero su nombre explica la intención mejor que su cuerpo, lo que no es un elemento perezoso en absoluto.

## Cuándo no usarlo

Integra el elemento en lugar de tolerarlo cuando:

- Quienes leen lo abren una y otra vez, no encuentran nada interesante y vuelven al llamador.
- Se le está añadiendo lógica nueva simplemente porque existe, lo que hace crecer una responsabilidad mal ubicada.
- Es una de varias capas perezosas apiladas, así que una llamada simple viaja por tres archivos.
- Existe solo porque «quizá lo necesitemos después» y el después no ha llegado; trátalo como [Generalidad especulativa](../generalidad-especulativa/) y quítalo.
- Obliga a hacer conexiones extra, como registros de inyección de dependencias o preparación de mocks, que cuestan más de lo que vale el elemento.

## Patrones relacionados

- [Generalidad especulativa](../generalidad-especulativa/): un elemento construido para un futuro imaginado es perezoso por una razón específica; el elemento perezoso cubre los elementos que son delgados por cualquier razón, a menudo después de encogerse.
- [Intermediario innecesario](../intermediario-innecesario/): una clase cuyos métodos sobre todo reenvían a otro objeto; un tipo específico de pereza sobre la delegación.
- [Código muerto](../código-muerto/): código que nunca se ejecuta; un elemento perezoso sí se usa, pero no añade nada.
- [Integrar función](../integrar-función/), [Integrar clase](../integrar-clase/), [Colapsar jerarquía](../colapsar-jerarquía/): las refactorizaciones que eliminan el olor.
- [Mantenlo simple](../mantenlo-simple/): el principio que viola el olor.
- [Indirección](../indirección/): cada elemento añade indirección; este olor es la indirección que dejó de pagarse a sí misma.
- [Clase grande](../clase-grande/): el fallo opuesto; extraer de una clase grande se puede pasar de la raya y producir piezas perezosas.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999, donde el olor aparece como «Lazy Class».
- Martin Fowler, «Inline Class», catálogo de Refactoring. <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, «Inline Function», catálogo de Refactoring. <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, «Collapse Hierarchy», catálogo de Refactoring. <https://refactoring.com/catalog/collapseHierarchy.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, capítulo 4, «Modules Should Be Deep».
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, «A Taxonomy and an Initial Empirical Study of Bad Smells in Code», Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. Agrupa Lazy Class con los olores «prescindibles».
- Martin Fowler, «CodeSmell», martinfowler.com. <https://martinfowler.com/bliki/CodeSmell.html>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
