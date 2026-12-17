---
title: Composición sobre herencia
slug: composición-sobre-herencia
category: principles
kind: principle
summary: Prefiere construir el comportamiento combinando objetos pequeños que guardan referencias entre sí antes que extender clases, y reserva la herencia para relaciones "es un" genuinas y estables.
aliases:
  - Principio de reutilización por composición
  - Favorece la composición sobre la herencia
  - Composition over Inheritance
  - Composite Reuse Principle
  - Favor composition over inheritance
tags:
  - object-oriented-design
  - reuse
  - coupling
  - delegation
related:
  - estrategia
  - decorador
  - reemplazar-subclase-con-delegado
  - reemplazar-superclase-con-delegado
  - principio-de-sustitución-de-liskov
  - legado-rechazado
  - problema-del-yoyó
  - método-plantilla
---
# Composición sobre herencia

## Resumen

Composición sobre herencia dice que cuando quieres reutilizar o variar un comportamiento, normalmente deberías darle a un objeto una referencia a otro objeto que aporta ese comportamiento, en lugar de hacerlo una subclase. La herencia acopla una subclase a la implementación de su padre, fija la relación en tiempo de compilación y obliga a que cada variación entre en una sola jerarquía. La composición mantiene independientes las partes, te permite intercambiarlas en tiempo de ejecución y te deja combinar variaciones con libertad. La herencia sigue siendo la herramienta correcta para relaciones de subtipo verdaderas que están diseñadas para la extensión.

## Enunciado

La formulación canónica viene de *Design Patterns: Elements of Reusable Object-Oriented Software* (1994) de Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, la «Banda de los Cuatro»:

> Favorece la composición de objetos sobre la herencia de clases.

Joshua Bloch convirtió el mismo punto en el título de un ítem de *Effective Java*: «Favor composition over inheritance» (el ítem 16 en la segunda edición, el ítem 18 en la tercera). Ambos usan «favorece», no «siempre». El principio es una opción por defecto, y la carga de la prueba recae en la herencia.

## Origen

El debate es tan antiguo como la programación orientada a objetos. Simula y Smalltalk hicieron de la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) la característica estelar, y el diseño orientado a objetos temprano a menudo trataba las jerarquías de clases profundas como el principal vehículo de reutilización. A finales de los ochenta, quienes practicaban habían visto los costes: jerarquías difíciles de cambiar, subclases que se rompían cuando sus padres cambiaban y clases que heredaban métodos que no querían.

La Banda de los Cuatro distinguió dos tipos de reutilización. La «reutilización de caja blanca» mediante la herencia deja que la subclase vea los detalles internos de su padre y dependa de ellos. La «reutilización de caja negra» mediante la composición deja que los objetos se usen entre sí solo a través de sus interfaces. Observaron que la herencia se define de forma estática en tiempo de compilación y que, como expone a una subclase a los detalles de implementación de su padre, a menudo se dice que rompe el encapsulamiento. Muchos de sus patrones, incluidos la [Estrategia](../estrategia/), el [Decorador](../decorador/), el Puente y el Estado, son aplicaciones de la composición a problemas que de otro modo producirían una subclase por cada combinación.

Leonid Mikhajlov y Emil Sekerinski formalizaron el riesgo en su artículo de ECOOP de 1998 «A Study of the Fragile Base Class Problem», que muestra cómo cambios aparentemente seguros a una clase base pueden romper subclases que quien escribió la clase base nunca ha visto. *Effective Java* de Bloch dio el ejemplo práctico más citado: una subclase de `HashSet` que cuenta las inserciones sobrescribiendo tanto `add` como `addAll`, y cuenta doble porque el `addAll` del padre resulta llamar a `add`. Su corrección es una clase envoltorio que reenvía a un conjunto que contiene, la misma estructura que el patrón Decorador.

Los lenguajes más nuevos han tomado la lección en serio. Go no tiene herencia de clases y ofrece la incrustación de structs, una forma de composición con reenvío automático. Rust usa traits para el comportamiento compartido y no tiene herencia de implementación entre structs.

## Explicación

La [composición](https://en.wikipedia.org/wiki/Composition_over_inheritance) significa que un objeto logra su comportamiento guardando referencias a otros objetos y llamándolos, lo que a menudo se llama [delegación](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) o reenvío. La herencia significa que una clase toma los campos y los métodos de su padre y puede sobrescribir algunos.

La herencia crea cuatro tipos de acoplamiento que la composición evita:

- **Acoplamiento de implementación.** Una subclase que sobrescribe un método puede depender en silencio de qué otros métodos llama el padre internamente. Ese autouso rara vez está documentado y puede cambiar en cualquier versión. Este es el [problema de la clase base frágil](https://en.wikipedia.org/wiki/Fragile_base_class).
- **Enlace estático.** El padre de una clase se fija cuando se escribe el código. No puedes decidir en tiempo de ejecución que este pedido en particular debería usar otro comportamiento de precios.
- **Un solo eje de variación.** Una jerarquía varía a lo largo de una dimensión a la vez. Si necesitas variar dos cosas independientes, como el formato de exportación y la compresión, la herencia te da una clase por combinación, que es el comienzo de las [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/).
- **Herencia de interfaz que no pediste.** Una subclase hereda cada método público, incluidos los que no tienen sentido para ella. *Refactoring* de Fowler llama a esto [Legado rechazado](../legado-rechazado/).

La composición cambia estos acoplamientos por un cableado más explícito. Escribes métodos que reenvían, defines interfaces y pasas los colaboradores mediante los constructores. La recompensa es que cada parte depende solo de las interfaces de las demás, las partes se pueden reemplazar en tiempo de ejecución y las variaciones independientes se combinan sin clases nuevas.

El principio no condena la herencia. El subtipado, donde una subclase puede ocupar el lugar de su padre en todas partes (el [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/)), es un uso sólido. También lo es heredar de una clase que se diseñó y documentó de forma explícita para la extensión, como la clase base de un framework con ganchos bien definidos, la disposición clásica del [Método plantilla](../método-plantilla/). El consejo complementario de Bloch es diseñar y documentar para la herencia, o bien prohibirla.

## Ejemplo

El carrito de compras de una tienda necesita una variante de fidelización que otorgue un punto por dólar. El enfoque obvio extiende el carrito:

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

class Cart {
  protected readonly items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    for (const item of items) this.addItem(item); // self-use: an undocumented detail
  }

  totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

class LoyaltyCart extends Cart {
  pointsEarned = 0;

  override addItem(item: LineItem): void {
    super.addItem(item);
    this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }

  override addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    super.addItems(list);
    for (const item of list) this.pointsEarned += Math.floor((item.unitPriceCents * item.qty) / 100);
  }
}

const cart = new LoyaltyCart();
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
console.log(cart.pointsEarned); // 100, not 50: points counted twice
```

Los puntos se cuentan doble porque `Cart.addItems` llama a `this.addItem`, que despacha a la sobrescritura. Quien lo note puede borrar la sobrescritura de `addItems`, lo que corrige el error solo mientras `Cart` siga llamando a `addItem` internamente. Cuando el equipo del carrito después «optimiza» `addItems` a `this.items.push(...items)`, los puntos de fidelización dejan de otorgarse en silencio para las adiciones masivas. Nadie tocó `LoyaltyCart`, y su comportamiento cambió. La subclase además tiene acceso de escritura a `items` y hereda cada futuro método público de `Cart`, lo quiera o no.

Aquí está la versión compuesta:

```typescript
interface LineItem {
  readonly sku: string;
  readonly unitPriceCents: number;
  readonly qty: number;
}

interface ShoppingCart {
  addItem(item: LineItem): void;
  addItems(items: Iterable<LineItem>): void;
  totalCents(): number;
}

class BasicCart implements ShoppingCart {
  readonly #items: LineItem[] = [];

  addItem(item: LineItem): void {
    this.#items.push(item);
  }

  addItems(items: Iterable<LineItem>): void {
    this.#items.push(...items); // free to change: nobody can depend on self-use
  }

  totalCents(): number {
    return this.#items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  }
}

interface PointsPolicy {
  pointsFor(item: LineItem): number;
}

const onePointPerDollar: PointsPolicy = {
  pointsFor: (item) => Math.floor((item.unitPriceCents * item.qty) / 100),
};

const doublePointsOnTea: PointsPolicy = {
  pointsFor: (item) => onePointPerDollar.pointsFor(item) * (item.sku.startsWith("TEA-") ? 2 : 1),
};

class LoyaltyCart implements ShoppingCart {
  #points = 0;

  constructor(
    private readonly inner: ShoppingCart,
    private policy: PointsPolicy,
  ) {}

  addItem(item: LineItem): void {
    this.inner.addItem(item);
    this.#points += this.policy.pointsFor(item);
  }

  addItems(items: Iterable<LineItem>): void {
    const list = [...items];
    this.inner.addItems(list);
    for (const item of list) this.#points += this.policy.pointsFor(item);
  }

  totalCents(): number {
    return this.inner.totalCents();
  }

  usePolicy(policy: PointsPolicy): void {
    this.policy = policy; // swap behavior at runtime, for a promotion
  }

  get pointsEarned(): number {
    return this.#points;
  }
}

// Usage
const cart = new LoyaltyCart(new BasicCart(), onePointPerDollar);
cart.addItems([{ sku: "TEA-01", unitPriceCents: 25_00, qty: 2 }]);
cart.usePolicy(doublePointsOnTea);
cart.addItem({ sku: "TEA-02", unitPriceCents: 10_00, qty: 1 });
console.log(cart.totalCents(), cart.pointsEarned); // 6000 70
```

`LoyaltyCart` depende solo de la interfaz `ShoppingCart`. Cuando llama a `inner.addItems`, lo que sea que haga internamente el carrito interior no puede volver a alcanzar a `LoyaltyCart`, así que el recuento doble no puede ocurrir y el carrito base es libre de cambiar su implementación. La regla de puntos es una [Estrategia](../estrategia/) que puede cambiar a mitad de la sesión por una promoción. Y como `LoyaltyCart` es en sí un `ShoppingCart`, se apila con otros envoltorios, como un `TaxedCart` o un `AuditedCart`, en cualquier orden, que es el patrón [Decorador](../decorador/). Con la herencia, cada combinación habría necesitado su propia subclase.

El coste también es visible: `totalCents` es un método que reenvía, y cada método que se agregue a `ShoppingCart` necesita uno en cada envoltorio.

## Cuándo usarlo

- Cuando quieres reutilizar el comportamiento de una clase que no te pertenece o que no se diseñó para la extensión.
- Cuando el comportamiento debe variar en tiempo de ejecución, por objeto o por configuración.
- Cuando varían dos o más dimensiones independientes, como el formato y el transporte, o los precios y los impuestos.
- Cuando una subclase sobrescribiría métodos cuyos patrones de llamada internos no controlas.
- Cuando una posible subclase necesita solo parte de la interfaz del padre.
- Cuando las pruebas serían más fáciles con colaboradores que puedes sustituir mediante parámetros del constructor.

## Cuándo no usarlo

- Cuando hay una relación «es un» genuina y estable y las subclases respetan el Principio de sustitución de Liskov.
- Cuando un framework o una clase base está diseñado y documentado de forma explícita para la extensión mediante ganchos, como con el Método plantilla.
- Cuando la jerarquía de tipos es cerrada y pequeña, como un conjunto sellado de tipos de nodos de un AST, y cada variante comparte la mayor parte del comportamiento.
- Cuando el reenvío requeriría docenas de métodos repetitivos sin ganancia de flexibilidad.
- En lenguajes o frameworks donde la herencia es el punto de integración idiomático, como algunos toolkits de interfaz y ORM, y pelear contra la convención cuesta más de lo que ahorra.

## Cómo aplicar el principio

- **Pregunta «¿es un» o «tiene un»?** Si la respuesta honesta es «usa» o «tiene», compón. Si es «es una clase de», verifica la sustituibilidad antes de heredar.
- **Extrae la parte que varía.** Encuentra el comportamiento que difiere entre las posibles subclases, dale una interfaz e inyéctalo.
- **Programa contra interfaces.** Quienes llaman deberían depender de `ShoppingCart`, no de `BasicCart`, para que los envoltorios encajen sin problema.
- **Inyecta los colaboradores.** Pasa las partes mediante los constructores, lo que hace explícita la composición y fáciles las pruebas. Ver [Inyección de dependencias](../inyección-de-dependencias/).
- **Refactoriza las jerarquías existentes de forma gradual.** [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) y [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) de Fowler dan mecánicas seguras y paso a paso.
- **Sella lo que no diseñas para la extensión.** Marca las clases como `final` donde el lenguaje lo permita, o documenta que no están pensadas para heredarse. En TypeScript, prefiere exportar interfaces y funciones fábrica en lugar de clases base.

## Mal uso y límites

La composición se puede exagerar. Un sistema donde cada comportamiento es un objeto diminuto inyectado, cableado por un contenedor, puede ser más difícil de seguir que una jerarquía de dos niveles. Quienes leen saltan entre interfaces para encontrar qué implementación se ejecuta, y el cableado mismo se vuelve un problema de configuración. Usa la composición donde la variación sea real, no en todas partes.

El reenvío es código repetitivo, y el código repetitivo se desalinea. Cuando la interfaz envuelta crece, los envoltorios también deben crecer, y un método olvidado pierde comportamiento en silencio. Los lenguajes con soporte para delegación (la palabra clave `by` de Kotlin, la incrustación de Go) reducen esto; en TypeScript, mantén pequeñas las interfaces, como recomienda el Principio de segregación de interfaces.

La composición también rompe la identidad de los objetos de formas que pueden sorprender. Un objeto envuelto que pasa `this` a un callback se pasa a sí mismo, no a su envoltorio, así que los callbacks se saltan el comportamiento del envoltorio. Este «problema del self» es una razón por la que la herencia todavía tiene su lugar.

Por último, el principio a veces se lee como «la herencia es mala». No lo es. Los mixins, las clases base abstractas para la infraestructura compartida y los puntos de extensión bien diseñados son legítimos. El [Problema del yoyó](../problema-del-yoyó/) y las clases base frágiles vienen de jerarquías profundas y sin diseño, no de la herencia como tal.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las partes dependen solo de interfaces, no de los detalles internos de las demás | Requiere código de reenvío, que es repetitivo |
| El comportamiento se puede intercambiar en tiempo de ejecución y por objeto | Más objetos y más cableado que entender |
| Las variaciones independientes se combinan sin una explosión de clases | La identidad y `this` se comportan distinto que con la herencia |
| Las implementaciones base pueden cambiar sin romper a los clientes | Es más difícil compartir estado protegido o comportamiento por defecto |
| Es más fácil de probar con colaboradores sustituidos | Se puede abusar de ella hasta formar un laberinto de indirecciones diminutas |

La tensión central está entre la comodidad y el acoplamiento. La herencia te da reutilización casi sin código, al precio de atar la subclase a la implementación del padre para siempre. La composición hace la relación explícita y estrecha, al precio de escribirla. Para las relaciones que cambiarán, o que cruzan fronteras de propiedad, paga el precio de la composición. Para las jerarquías estables y diseñadas para la extensión dentro de un solo módulo, la herencia está bien.

## Patrones relacionados

- [Estrategia](../estrategia/): compone un algoritmo que varía dentro de un objeto en lugar de heredar.
- [Decorador](../decorador/): agrega comportamiento envolviendo un objeto con la misma interfaz, la estructura del carrito compuesto.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/): la refactorización que convierte una subclase en un delegado compuesto.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): la refactorización para una subclase que heredó por comodidad y no por sustituibilidad.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): la prueba de cuándo la herencia es sólida.
- [Legado rechazado](../legado-rechazado/): el smell de una subclase que no quiere lo que hereda.
- [Problema del yoyó](../problema-del-yoyó/): el coste de legibilidad de las jerarquías profundas.
- [Método plantilla](../método-plantilla/): la alternativa basada en la herencia, apropiada cuando una clase base está diseñada para la extensión.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. <https://www.informit.com/store/design-patterns-elements-of-reusable-object-oriented-9780201633610>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018, ítem 18, «Favor composition over inheritance», e ítem 19, «Design and document for inheritance or else prohibit it». <https://www.informit.com/store/effective-java-9780134685991>
- Leonid Mikhajlov y Emil Sekerinski, «A Study of the Fragile Base Class Problem», *ECOOP '98*, Lecture Notes in Computer Science, Springer, 1998. <https://doi.org/10.1007/BFb0054099>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Replace Subclass with Delegate, Replace Superclass with Delegate y Refused Bequest. <https://martinfowler.com/books/refactoring.html>
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly, 2020.
- The Go Authors, «Effective Go: Embedding». <https://go.dev/doc/effective_go#embedding>
- Wikipedia, «Fragile base class». <https://en.wikipedia.org/wiki/Fragile_base_class>
- Wikipedia, «Composition over inheritance». <https://en.wikipedia.org/wiki/Composition_over_inheritance>
