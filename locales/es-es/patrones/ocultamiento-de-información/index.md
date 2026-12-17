---
title: Ocultamiento de información
slug: ocultamiento-de-información
category: principles
kind: principle
summary: Oculta dentro de un módulo cada decisión de diseño que probablemente cambie, detrás de una interfaz que revele lo menos posible, para que la decisión pueda cambiar sin propagarse por el sistema.
aliases:
  - Encapsulamiento
  - Principio de Parnas
  - Information Hiding
  - Encapsulation
  - Parnas's principle
tags:
  - modularity
  - encapsulation
  - interfaces
  - coupling
related:
  - separación-de-responsabilidades
  - ley-de-deméter
  - módulo
  - abstracción-con-fugas
  - variaciones-protegidas
  - datos-privados-de-clase
  - encapsular-colección
  - encapsular-variable
---
# Ocultamiento de información

## Resumen

El ocultamiento de información es la práctica de poner cada decisión de diseño difícil o que probablemente cambie dentro de un solo módulo, y exponer solo una interfaz que no revele la decisión. Quienes llaman dependen de lo que hace un módulo, no de cómo lo hace, así que el «cómo» puede cambiar sin romperlos. David Parnas introdujo la idea a principios de los setenta, y sigue siendo el criterio individual más útil para decidir dónde van las fronteras de los módulos.

## Enunciado

En términos simples, siguiendo a Parnas:

> Descompón un sistema de modo que cada módulo le oculte una decisión de diseño al resto del sistema, eligiendo las decisiones que tienen más probabilidad de cambiar. La interfaz del módulo debería revelar lo menos posible sobre su funcionamiento interno.

La «información» oculta no son datos secretos en un sentido de seguridad. Es conocimiento: un formato de datos, un algoritmo, una disposición de almacenamiento, una elección de proveedor, una suposición de orden, un detalle de hardware. Si dos módulos conocen el mismo hecho de este tipo, un cambio en ese hecho debe hacerse en ambos. El ocultamiento de información significa organizar el código para que solo un módulo lo sepa.

## Origen

David L. Parnas expuso el principio en su artículo de 1972 «On the Criteria To Be Used in Decomposing Systems into Modules», publicado en *Communications of the ACM*. Comparó dos formas de modularizar un programa pequeño que produce un índice KWIC (palabra clave en contexto). La descomposición convencional seguía los pasos del procesamiento: entrada, desplazamiento circular, orden alfabético, salida. Cada módulo era simple, pero cada módulo conocía los formatos de datos compartidos, así que cambiar cómo se guardaban las líneas en memoria afectaba a casi todos. La descomposición alternativa le daba a cada módulo la responsabilidad de una decisión de diseño (cómo se guardan las líneas, cómo se representan los desplazamientos, cómo ocurre el ordenamiento) y ocultaba esa decisión detrás de una interfaz de funciones. Los mismos cambios se quedaban entonces dentro de módulos individuales.

La conclusión de Parnas fue que un diagrama de flujo de los pasos del procesamiento es una mala guía para las fronteras de los módulos. En su lugar, deberías empezar con una lista de las decisiones de diseño difíciles o cambiables y diseñar cada módulo para ocultar una de ellas.

El artículo cambió el pensamiento del campo, aunque no de inmediato. Fred Brooks, en la edición original de 1975 de *The Mythical Man-Month*, sostuvo que cada programador de un proyecto debía ver todos sus materiales. En la edición de aniversario de 1995, se retractó y escribió: «Parnas tenía razón, y yo estaba equivocado». Parnas, Paul Clements y David Weiss mostraron después el enfoque a gran escala en su artículo de 1985 «The Modular Structure of Complex Systems», que describe una guía de módulos para el software de vuelo del avión A-7E de la Marina de Estados Unidos.

El [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding) es la base de los tipos abstractos de datos, de los sistemas de módulos de los lenguajes desde Modula-2 y Ada en adelante y del [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) orientado a objetos. Los términos a menudo se usan como sinónimos; una distinción útil es que el ocultamiento de información es el principio de diseño, y el encapsulamiento (agrupar los datos con las operaciones sobre ellos y restringir el acceso) es un mecanismo del lenguaje para lograrlo.

## Explicación

Cada frontera de módulo es una apuesta sobre el cambio. Una interfaz dice, en efecto, «esta parte es estable; todo lo que está detrás puede cambiar». El ocultamiento de información te pide hacer esa apuesta de forma deliberada, identificando qué decisiones son inciertas y poniendo cada una detrás de una frontera.

Buenos candidatos para ocultar incluyen:

- **Representaciones de datos.** Si las existencias son un solo número, una lista de lotes o filas en una base de datos.
- **Algoritmos y políticas.** Cómo se redondean los precios, qué almacén surte un pedido, cómo se espacian los reintentos.
- **Dependencias externas.** Qué proveedor de pagos, qué broker de mensajes, qué formato de archivo.
- **Detalles de la plataforma.** Llamadas al sistema operativo, peculiaridades del hardware, protocolos de red.
- **Suposiciones de orden y de tiempo.** Que la inicialización debe preceder al uso, o que las escrituras se agrupan en lotes.

El ocultamiento funciona solo si la interfaz misma no filtra la decisión. Un método llamado `getStockMap(): Map<string, number>` no oculta nada; publica la representación con un getter delante. *A Philosophy of Software Design* de John Ousterhout llama a la alternativa un «módulo profundo»: una interfaz simple sobre una funcionalidad sustancial, donde la interfaz es mucho más pequeña que la implementación que oculta. Llama a la falla opuesta «fuga de información»: el mismo conocimiento que aparece en varios módulos, de modo que deben cambiar juntos.

Hay un límite a lo que cualquier interfaz puede ocultar. La observación de Hyrum Wright, conocida como la Ley de Hyrum, dice: «Con un número suficiente de usuarios de una API, no importa lo que prometas en el contrato: alguien dependerá de todos los comportamientos observables de tu sistema». El orden de iteración, los tiempos, el texto de los mensajes de error: quienes llaman los encontrarán y dependerán de ellos. El ocultamiento de información reduce esta exposición; no puede eliminarla. Por eso la interfaz debería revelar lo menos posible, y por eso las pruebas y la documentación deberían declarar qué comportamientos se prometen.

## Ejemplo

Un sistema de almacén lleva la cuenta de las existencias disponibles. Una primera versión expone sus datos directamente:

```typescript
// Leaky: the representation is the interface.
export class Inventory {
  public readonly onHand = new Map<string, number>(); // sku -> units
}

// Callers everywhere know that stock is "a number per SKU".
function reserveForOrder(inventory: Inventory, sku: string, qty: number): boolean {
  const available = inventory.onHand.get(sku) ?? 0;
  if (available < qty) return false;
  inventory.onHand.set(sku, available - qty);
  return true;
}

function lowStockReport(inventory: Inventory): string[] {
  return [...inventory.onHand].filter(([, units]) => units < 5).map(([sku]) => sku);
}
```

Luego el negocio pide dos cambios: las reservaciones deben vencer si un pedido no se paga en 30 minutos, y las existencias deben llevarse por almacén. Con la representación pública, ambos cambios tocan a cada llamador, incluidos el informe, el pago y cualquier script que alguna vez haya fijado un valor en el mapa. Peor aún, nada impide que un llamador escriba un número negativo.

Aquí hay una versión que oculta la representación y la política de reservaciones:

```typescript
export interface Reservation {
  readonly id: string;
  readonly sku: string;
  readonly qty: number;
}

export class Inventory {
  // Private (runtime-enforced) state: callers cannot see or depend on it.
  #lots = new Map<string, Map<string, number>>(); // sku -> warehouse -> units
  #holds = new Map<string, Reservation & { expiresAt: number }>();
  #nextId = 1;

  constructor(
    private readonly holdMs = 30 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  receive(sku: string, warehouse: string, qty: number): void {
    if (!Number.isInteger(qty) || qty <= 0) throw new RangeError("qty must be a positive integer");
    const byWarehouse = this.#lots.get(sku) ?? new Map<string, number>();
    byWarehouse.set(warehouse, (byWarehouse.get(warehouse) ?? 0) + qty);
    this.#lots.set(sku, byWarehouse);
  }

  available(sku: string): number {
    this.#expireHolds();
    const total = [...(this.#lots.get(sku)?.values() ?? [])].reduce((a, b) => a + b, 0);
    const held = [...this.#holds.values()].filter((h) => h.sku === sku).reduce((a, h) => a + h.qty, 0);
    return total - held;
  }

  reserve(sku: string, qty: number): Reservation | undefined {
    if (this.available(sku) < qty) return undefined;
    const reservation = { id: `res_${this.#nextId++}`, sku, qty };
    this.#holds.set(reservation.id, { ...reservation, expiresAt: this.now() + this.holdMs });
    return reservation;
  }

  release(reservationId: string): void {
    this.#holds.delete(reservationId);
  }

  lowStock(threshold: number): readonly string[] {
    return [...this.#lots.keys()].filter((sku) => this.available(sku) < threshold);
  }

  #expireHolds(): void {
    const now = this.now();
    for (const [id, hold] of this.#holds) if (hold.expiresAt <= now) this.#holds.delete(id);
  }
}

// Usage
const inventory = new Inventory();
inventory.receive("KETTLE-01", "reno", 3);
inventory.receive("KETTLE-01", "columbus", 4);

const hold = inventory.reserve("KETTLE-01", 5);
console.log(hold?.id, inventory.available("KETTLE-01")); // res_1 2
console.log(inventory.lowStock(5));                       // [ 'KETTLE-01' ]
```

Quienes llaman ahora conocen cuatro hechos: puedes recibir existencias, preguntar qué está disponible, reservar y liberar. No saben de almacenes, de vencimientos ni de cómo se guardan los apartados. Si el siguiente cambio mueve las existencias a una base de datos, o asigna las reservaciones a almacenes específicos, la interfaz se queda igual.

Dos detalles de TypeScript importan. Los campos `#` son elementos privados de JavaScript, que se imponen en tiempo de ejecución, mientras que la palabra clave `private` solo la verifica el compilador y desaparece en el código emitido. Y `lowStock` devuelve un arreglo nuevo tipado como `readonly`, así que quienes llaman no pueden meterse en las colecciones internas; devolver directamente una colección interna es una fuga común que atiende la refactorización [Encapsular colección](../encapsular-colección/).

## Cuándo usarlo

- Cuando una decisión de diseño es incierta, está en disputa o probablemente cambie: formatos de datos, proveedores, algoritmos, políticas.
- Cuando varias partes del sistema de otro modo necesitarían el mismo conocimiento para funcionar correctamente.
- Cuando una invariante debe cumplirse (existencias nunca negativas, saldos siempre conciliados) y necesitas un solo lugar donde imponerla.
- En las fronteras entre equipos, paquetes y servicios, donde los cambios deben ser independientes.
- Al envolver bibliotecas de terceros o API de la plataforma, para que el resto de tu código no dependa de sus peculiaridades.
- Cuando los detalles internos de un módulo son complejos y quienes llaman solo necesitan una pequeña parte de lo que sabe.

## Cuándo no usarlo

- Para los registros de datos simples cuyos campos son el punto, como los objetos de configuración, los eventos y los objetos de transferencia de datos.
- Cuando la decisión «oculta» en realidad es estable y conocida por todos, y envolverla solo agrega indirección.
- Cuando ocultar impediría a quienes llaman acceder a cosas que de verdad necesitan, como patrones de acceso críticos para el rendimiento, obligándolos a rodear la interfaz.
- Dentro de un módulo pequeño, donde que cada auxiliar le oculte algo a su vecino es excesivo.
- Como sustituto de la seguridad. Ocultar detalles de implementación en el código no es control de acceso.

## Cómo aplicar el principio

- **Lista primero las decisiones cambiables.** Antes de dibujar los módulos, anota lo que es incierto. Dale un hogar a cada elemento.
- **Diseña las interfaces desde el lado de quien llama.** Nombra las operaciones por lo que quienes llaman quieren lograr (`reserve`, `available`), no por la mecánica interna (`decrementCount`, `getHoldsMap`).
- **Mantén las interfaces pequeñas y profundas.** Prefiere unas cuantas operaciones poderosas a muchos getters y setters delgados.
- **Devuelve copias o vistas de solo lectura.** Nunca entregues colecciones internas mutables. Las refactorizaciones [Encapsular variable](../encapsular-variable/) y Encapsular colección de Fowler muestran cómo hacerlo en código existente.
- **Usa las herramientas del lenguaje.** Las exportaciones de módulos, los campos `#private` y los tipos no exportados hacen que la frontera se pueda imponer, no que sea solo una convención.
- **Oculta a los proveedores detrás de tus propias interfaces.** Un adaptador que te pertenece aísla la forma de la API de un tercero del resto del código.
- **Documenta lo que se promete.** Declara en qué comportamientos pueden confiar quienes llaman, para que los no documentados puedan cambiar.

## Mal uso y límites

Un mal uso común es el encapsulamiento mecánico: hacer privado cada campo y luego agregar un getter y un setter públicos para cada uno. La representación sigue siendo la interfaz, solo que con más tecleo. El ocultamiento de información trata de las decisiones, no de los modificadores de acceso.

Ocultar de más es la falla opuesta. Una interfaz que oculta demasiado obliga a quienes llaman a rodeos incómodos, como traer todo para calcular algo que el módulo podría haber expuesto directamente. Las abstracciones también tienen fugas: el antipatrón de la [Abstracción con fugas](../abstracción-con-fugas/) describe casos donde el rendimiento, los modos de falla o los tiempos exponen de todos modos los detalles internos. Un repositorio remoto puede ocultar el SQL, pero no puede ocultar que una llamada tarda 50 milisegundos y podría fallar.

La Ley de Hyrum pone un límite firme a las interfaces muy usadas: quienes llaman dependerán de comportamientos observables que nunca prometiste. Mitígalo manteniendo pequeñas las interfaces, documentando las garantías y a veces aleatorizando a propósito los comportamientos no especificados (algunos lenguajes aleatorizan el orden de iteración de los mapas hash por esta razón).

Por último, el ocultamiento de información hace más difícil la depuración cuando los detalles ocultos son exactamente lo que necesitas ver. Ofrece ganchos de diagnóstico, logs estructurados o herramientas de inspección que no formen parte de la interfaz normal.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios a las decisiones ocultas se quedan dentro de un solo módulo | Requiere un juicio previo sobre lo que probablemente cambie |
| Las invariantes se imponen en un solo lugar | Las interfaces pueden ocultar cosas que quienes llaman necesitan legítimamente |
| Los módulos se pueden construir, probar y reemplazar de forma independiente | Agrega indirección y a veces un costo de rendimiento |
| Reduce lo que cada persona del equipo debe saber para trabajar en una parte | Los detalles internos ocultos pueden hacer más difícil la depuración |
| Habilita el trabajo en paralelo de equipos con contratos estables | No puede evitar que quienes llaman dependan del comportamiento observable |

La tensión central está entre la protección y el acceso. Cada hecho que ocultas es uno que puedes cambiar con libertad, y uno que quienes llaman no pueden usar directamente. Oculta las decisiones con más probabilidad de cambiar, expón operaciones con la forma de lo que necesitan quienes llaman y vuelve a revisar la frontera cuando quienes llaman sigan rodeándola.

## Patrones relacionados

- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio más amplio; el ocultamiento de información da el criterio de dónde separar.
- [Ley de Deméter](../ley-de-deméter/): aplica el ocultamiento de información a la estructura de los grafos de objetos.
- [Módulo](../módulo/): la unidad estructural que oculta una decisión detrás de una interfaz.
- [Variaciones protegidas](../variaciones-protegidas/): el principio GRASP que reformula el ocultamiento de información como proteger a los elementos de la variación de otros.
- [Abstracción con fugas](../abstracción-con-fugas/): lo que pasa cuando los detalles ocultos escapan.
- [Datos privados de clase](../datos-privados-de-clase/): un patrón para restringir el acceso al estado de un objeto.
- [Encapsular colección](../encapsular-colección/): la refactorización que deja de entregar colecciones internas.
- [Encapsular variable](../encapsular-variable/): la refactorización que pone los datos muy usados detrás de funciones.

## Referencias y lecturas adicionales

- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM* 15(12), 1972, páginas 1053–1058. <https://doi.org/10.1145/361598.361623>
- David L. Parnas, Paul C. Clements y David M. Weiss, «The Modular Structure of Complex Systems», *IEEE Transactions on Software Engineering* SE-11(3), 1985, páginas 259–266. <https://doi.org/10.1109/TSE.1985.232209>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. <https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Encapsulate Variable, Encapsulate Collection y Encapsulate Record. <https://martinfowler.com/books/refactoring.html>
- Hyrum Wright, «Hyrum's Law». <https://www.hyrumslaw.com/>
- MDN Web Docs, «Private elements». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- Wikipedia, «Information hiding». <https://en.wikipedia.org/wiki/Information_hiding>
