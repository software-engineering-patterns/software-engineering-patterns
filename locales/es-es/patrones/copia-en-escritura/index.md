---
title: Copia en escritura
slug: copia-en-escritura
category: concurrency
kind: pattern
summary: Deja que muchos lectores compartan una copia de ciertos datos, y haz una copia privada solo en el momento en que alguien necesite cambiarlos.
aliases:
  - COW
  - Compartición implícita
  - Copia perezosa
  - Copy-on-Write
  - Implicit sharing
  - Lazy copy
tags:
  - concurrency
  - immutability
  - performance
  - memory
related:
  - objeto-inmutable
  - candado-de-lectura-escritura
  - control-de-concurrencia-optimista
  - memoria-transaccional-de-software
  - prototipo
  - peso-ligero
  - inicialización-diferida
---
# Copia en escritura

## Resumen

La copia en escritura (COW, por sus siglas en inglés) permite que varios dueños compartan una copia de ciertos datos mientras solo los lean. El primer dueño que quiere cambiar los datos obtiene su propia copia privada, cambia esa y deja a todos los demás viendo el original. Las copias no cuestan nada hasta que ocurre una escritura, y quienes leen nunca ven un cambio a medio terminar.

## También conocido como

COW, compartición implícita (implicit sharing, el nombre en Qt), copia perezosa (lazy copy). Cuando la copia la hace un escritor y luego se publica intercambiando una sola referencia, a la técnica a menudo se le llama «publicación con copia en escritura» o «read-copy-update», aunque Read-Copy-Update (RCU) en el kernel de Linux es un pariente más especializado con sus propias reglas para recuperar las versiones antiguas.

## Intención

Hacer barato el copiado posponiéndolo hasta que se necesite, y hacer segura la lectura sin candados garantizando que los datos que tiene un lector nunca se modifiquen en el lugar.

## Problema

Imagina un servicio de pedidos que mantiene una lista de listeners para los eventos de «pedido realizado»: un revisor de fraude, un enviador de correos, un registrador de analítica. Despachar un evento recorre la lista y espera a cada listener por turno. Mientras tanto, un cambio de bandera de funcionalidad puede suscribir un listener nuevo, y un listener que falla tres veces se da de baja solo.

Con un array mutable simple, esas dos actividades chocan. El despachador va por la mitad de `for (const listener of listeners)` cuando un `await` cede el control, otra solicitud llama a `unsubscribe` y el array se recorre debajo del bucle. Un listener se salta, u otro se ejecuta dos veces. En un lenguaje multihilo el mismo código puede lanzar una `ConcurrentModificationException` o corromper la memoria. Envolver cada acceso en un candado corrige la corrección, pero ahora cada despacho, que ocurre miles de veces por segundo, paga por una coordinación que solo se necesita cuando la lista cambia, lo que pasa unas cuantas veces al día.

Un segundo problema relacionado aparece en los tipos de valor. Un servicio de carritos de compras clona un carrito para que un cliente pueda probar una vista previa de «qué pasa si agrego este cupón». La mayoría de las vistas previas se descartan sin cambios. Copiar a fondo un carrito de 200 líneas por cada vista previa desperdicia memoria y tiempo en copias en las que nadie escribe.

Ambos problemas comparten una forma: las lecturas son frecuentes, las escrituras son raras, y el coste que quieres evitar es pagar por las escrituras en cada lectura.

## Contexto y fuerzas

- **Las lecturas superan por mucho a las escrituras.** Las listas de listeners, las tablas de enrutamiento, la configuración y las banderas de funcionalidad se leen en cada solicitud y cambian rara vez.
- **Quienes leen quieren una vista estable.** Un lector que recorre datos, posiblemente a través de puntos `await` o cambios de hilo, debería ver una versión consistente de principio a fin.
- **Los candados en el camino de lectura son caros.** Agregan latencia, contención y el riesgo de [interbloqueo](https://en.wikipedia.org/wiki/Deadlock).
- **Las copias son caras cuando son grandes o frecuentes.** Copiar en cada clonación desperdicia trabajo si la mayoría de los clones nunca se modifican.
- **La memoria es finita.** Varias versiones vivas de los mismos datos pueden coexistir mientras terminan los lectores antiguos.
- **Los escritores no deben perder los cambios de los otros.** Dos escritores que copian el mismo original y publican de forma independiente pueden sobrescribirse.

## Solución

Separa la identidad de una pieza de datos de su almacenamiento, y nunca mutes un almacenamiento que otra parte podría estar viendo.

Hay dos formas comunes.

**Copia perezosa sobre almacenamiento compartido.** Un clon comparte el almacenamiento del original e incrementa un recuento de compartición. Cada operación que muta primero pregunta «¿soy el único dueño de este almacenamiento?» Si sí, muta en el lugar. Si no, copia el almacenamiento, suelta su parte del antiguo y muta la copia fresca. Así es como [`fork()`](https://en.wikipedia.org/wiki/Fork_(system_call)) comparte las páginas de memoria entre los procesos padre e hijo, como se comportan los arrays de Swift y los contenedores de Qt, y como funciona el tipo `Cow` de Rust.

**Copiar y publicar.** Los lectores toman una referencia a la versión actual y la usan el tiempo que quieran. Un escritor copia la versión actual, modifica la copia y reemplaza la referencia de forma atómica. Los lectores que ya tienen la versión antigua se quedan con ella; los lectores nuevos ven la nueva. `CopyOnWriteArrayList` de Java funciona así.

Los participantes son:

- **Almacenamiento**: los bytes, el array o el árbol reales. Una vez compartido, se trata como de solo lectura.
- **Descriptor**: lo que tienen los clientes. Apunta al almacenamiento y sabe si es su dueño exclusivo.
- **Seguimiento de la compartición**: un recuento de referencias, una bandera de propiedad o el recolector de basura, según la forma.
- **Punto de publicación**: en la forma de copiar y publicar, la única referencia que los escritores intercambian y los lectores cargan.

La copia en escritura está muy relacionada con el patrón [Objeto inmutable](../objeto-inmutable/). Un objeto inmutable nunca cambia; un descriptor con copia en escritura parece mutable para su dueño mientras el almacenamiento de abajo se comporta como inmutable cada vez que está compartido.

## Estructura

```mermaid
sequenceDiagram
    participant A as Handle A
    participant B as Handle B
    participant S1 as Storage v1
    participant S2 as Storage v2
    A->>S1: owns (refs = 1)
    B->>S1: clone shares storage (refs = 2)
    A->>S1: read (no copy)
    B->>S1: write requested, refs > 1
    B->>S2: copy v1 into v2, mutate v2
    B-->>S1: release share (refs = 1)
    A->>S1: write in place (sole owner)
```

El descriptor A empieza como el único dueño de la versión 1. Clonar crea el descriptor B, que apunta al mismo almacenamiento, así que el clon cuesta un incremento de contador. Las lecturas a través de cualquiera de los descriptores tocan directamente el almacenamiento compartido. Cuando B quiere escribir, ve que otro descriptor comparte el almacenamiento, así que copia, libera su parte y escribe en su copia privada. A vuelve a ser el único dueño, así que su siguiente escritura ocurre en el lugar sin ninguna copia.

## Ejemplo

El primer ejemplo es el registro de listeners del problema, usando copiar y publicar. En JavaScript, una «escritura» y una «lectura» nunca ocurren literalmente en el mismo instante, pero un `await` a la mitad de un recorrido crea exactamente el intercalado que rompe el código ingenuo.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

type Listener = (event: OrderPlaced) => Promise<void>;

export class OrderEventBus {
  // Every published version is frozen and never mutated again.
  private listeners: readonly Listener[] = Object.freeze([]);

  subscribe(listener: Listener): () => void {
    this.listeners = Object.freeze([...this.listeners, listener]);
    return () => this.unsubscribe(listener);
  }

  unsubscribe(listener: Listener): void {
    const next = this.listeners.filter((l) => l !== listener);
    if (next.length !== this.listeners.length) this.listeners = Object.freeze(next);
  }

  async publish(event: OrderPlaced): Promise<void> {
    const snapshot = this.listeners; // one stable version for this dispatch
    for (const listener of snapshot) {
      try {
        await listener(event);
      } catch (error) {
        console.error("order listener failed", { orderId: event.orderId, error });
      }
    }
  }
}

const bus = new OrderEventBus();
let fraudFailures = 0;

const stopFraudCheck = bus.subscribe(async (event) => {
  const ok = await checkFraud(event);
  if (!ok && ++fraudFailures >= 3) stopFraudCheck(); // safe during dispatch
});
bus.subscribe(async (event) => sendConfirmationEmail(event.customerId, event.orderId));

await bus.publish({ orderId: "ord_1042", customerId: "cus_77", totalCents: 12_950 });

declare function checkFraud(event: OrderPlaced): Promise<boolean>;
declare function sendConfirmationEmail(customerId: string, orderId: string): Promise<void>;
```

El segundo ejemplo es la forma perezosa: una colección de líneas de carrito cuyos clones son gratis hasta que se cambian. JavaScript tiene un recolector de basura en lugar de destructores deterministas, así que el recuento de compartición solo baja cuando quien comparte copia y se separa. Eso basta: en el peor caso, ocurre una copia extra después de que un clon se descarta sin cambios.

```typescript
class SharedStorage<T> {
  refs = 1;
  constructor(public readonly items: T[]) {}
}

export class CowList<T> implements Iterable<T> {
  private constructor(private storage: SharedStorage<T>) {}

  static from<T>(items: Iterable<T>): CowList<T> {
    return new CowList(new SharedStorage([...items]));
  }

  clone(): CowList<T> {
    this.storage.refs++;
    return new CowList(this.storage); // O(1): no items copied
  }

  get length(): number {
    return this.storage.items.length;
  }

  at(index: number): T | undefined {
    return this.storage.items.at(index);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.storage.items[Symbol.iterator]();
  }

  push(item: T): void {
    this.writable().push(item);
  }

  update(index: number, change: (item: T) => T): void {
    const items = this.writable();
    if (index < 0 || index >= items.length) throw new RangeError(`no line at ${index}`);
    items[index] = change(items[index]!);
  }

  private writable(): T[] {
    if (this.storage.refs > 1) {
      this.storage.refs--; // give up our share of the old storage
      this.storage = new SharedStorage(this.storage.items.slice());
    }
    return this.storage.items;
  }
}

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const cart = CowList.from<CartLine>([
  { sku: "KB-101", quantity: 1, unitPriceCents: 8_900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2_450 },
]);

const preview = cart.clone(); // shares storage
preview.update(0, (line) => ({ ...line, unitPriceCents: Math.round(line.unitPriceCents * 0.9) }));

console.log(cart.at(0)?.unitPriceCents);    // 8900: original untouched
console.log(preview.at(0)?.unitPriceCents); // 8010: preview has its own copy
```

Fíjate en que los objetos de línea se reemplazan, nunca se mutan. Un contenedor con copia en escritura solo protege su propia estructura; si `update` mutara directamente `line.unitPriceCents`, el carrito original vería el cambio a través del objeto compartido.

## Cuándo usarlo

- Los datos se leen mucho con más frecuencia de lo que se escriben, como las listas de listeners, las tablas de enrutamiento, los conjuntos de permisos y las instantáneas de configuración.
- Los lectores necesitan una vista consistente a través de recorridos, puntos `await` o cómputos largos, y no deberían bloquear a los escritores ni ser bloqueados por ellos.
- Clonas valores seguido y la mayoría de los clones nunca se modifican, como las vistas previas, los puntos de control para deshacer y las bifurcaciones de procesos.
- Los datos son lo bastante pequeños, o lo bastante estructurados, para que copiarlos en cada escritura sea costeable.
- Quieres semántica de valor (la asignación se comporta como una copia) sin pagar por copias anticipadas.

## Cuándo no usarlo

- Las escrituras son frecuentes. Copiar un array de 10 000 elementos en cada inserción convierte una operación O(1) en O(n) e inunda el recolector de basura.
- Los datos son grandes y las escrituras están dispersas. Usa una [estructura de datos persistente](https://en.wikipedia.org/wiki/Persistent_data_structure) con compartición estructural, que copia solo el camino cambiado, en lugar de una copia de toda la colección.
- Los escritores deben coordinarse entre sí en una lógica de leer, modificar y escribir. La copia en escritura mantiene seguros a los lectores pero no hace nada para evitar que dos escritores pierdan las actualizaciones del otro; necesitas el [Control de concurrencia optimista](../control-de-concurrencia-optimista/) o un candado alrededor de los escritores.
- Los lectores siempre deben ver el valor más reciente. Los lectores con copia en escritura pueden legítimamente actuar sobre una instantánea ligeramente desactualizada.
- Los elementos son objetos mutables compartidos entre versiones. La copia del contenedor es superficial, así que el patrón da una falsa sensación de aislamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Lecturas sin candados y sin espera, con una instantánea estable | Cada escritura paga por una copia, O(n) para las colecciones planas |
| Los clones son O(1) hasta que se escriben | Varias versiones pueden estar vivas a la vez, lo que sube el pico de memoria |
| Los lectores y los escritores nunca se bloquean entre sí | Los lectores pueden actuar sobre datos desactualizados |
| Fácil de razonar: el almacenamiento compartido nunca se muta | Los escritores concurrentes todavía necesitan su propia coordinación |
| Encaja de forma natural con la semántica de valor y el deshacer | Las copias superficiales filtran mutaciones a través de los elementos compartidos |

La tensión central está entre el coste de lectura y el coste de escritura. La copia en escritura hace las lecturas tan baratas como pueden ser empujando toda la coordinación y el copiado hacia los escritores. Eso es un trato excelente cuando las escrituras son raras y uno terrible cuando son comunes. Mide la proporción de lecturas a escrituras y el tamaño de los datos antes de comprometerte. Si las escrituras son frecuentes pero los lectores todavía necesitan instantáneas, considera la compartición estructural o un [Candado de lectura-escritura](../candado-de-lectura-escritura/), que permite que los lectores avancen en paralelo pero los hace esperar mientras un escritor tiene el candado.

## Notas de implementación

- **Publica de forma atómica.** En los entornos de ejecución multihilo, el intercambio de la referencia debe ser atómico y debe publicar la copia completamente construida, por ejemplo, mediante un campo `volatile` en Java o un puntero atómico en C++ y Rust. En JavaScript basta una asignación simple porque el código entre puntos `await` se ejecuta sin interrupción.
- **Serializa a los escritores.** Dos escritores que leen ambos la versión 5, la copian y la publican perderán en silencio un cambio. Protege el camino de escritura con un mutex, un bucle de comparar e intercambiar o una sola tarea escritora.
- **Congela las versiones publicadas.** `Object.freeze` en desarrollo atrapa el código que muta por accidente una instantánea compartida. Los arrays `readonly` de TypeScript lo atrapan en tiempo de compilación.
- **Conoce la revisión de unicidad.** Con recuento de referencias, «¿soy el único dueño?» es una revisión de contador (`isKnownUniquelyReferenced` de Swift, `use_count` de C++). Con recolección de basura no puedes saberlo, así que registras la compartición de forma explícita, como hace el ejemplo.
- **Vigila la memoria con lectores largos.** Un lector que retiene una instantánea durante minutos mantiene viva toda esa versión. En los kernels y las bases de datos, recuperar las versiones antiguas es la parte difícil del diseño.
- **Prueba los intercalados.** Escribe pruebas que den de baja durante el despacho y verifiquen que cada listener de la instantánea se ejecutó exactamente una vez.

## Usos conocidos

- `fork()` de Unix y Linux comparte las páginas de memoria del padre con el hijo y copia una página solo cuando cualquiera de los procesos escribe en ella.
- `CopyOnWriteArrayList` y `CopyOnWriteArraySet` de Java en `java.util.concurrent` copian el array de respaldo en cada mutación y les dan una instantánea a los iteradores.
- Los arrays, diccionarios y cadenas de la biblioteca estándar de Swift usan copia en escritura para la semántica de valor.
- Las clases contenedoras de Qt y `QString` usan compartición implícita.
- `std::borrow::Cow` de Rust guarda datos prestados o propios y clona solo cuando se pide acceso mutable.
- Los sistemas de archivos con copia en escritura como ZFS y Btrfs nunca sobrescriben bloques vivos, lo que hace baratas las instantáneas.
- Immer, una biblioteca de JavaScript, te permite escribir código que muta contra un borrador y produce un estado inmutable nuevo con compartición estructural.

## Patrones relacionados

- [Objeto inmutable](../objeto-inmutable/): el almacenamiento detrás de un descriptor compartido con copia en escritura es en efecto inmutable; la copia en escritura agrega encima una mutación barata y local del dueño.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): una alternativa para datos con muchas lecturas que evita las copias pero hace que los lectores esperen a los escritores.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): el acompañante habitual que evita que los escritores concurrentes se sobrescriban entre sí cuando publican versiones nuevas.
- [Memoria transaccional de software](../memoria-transaccional-de-software/): generaliza «trabaja sobre una versión privada y luego publica» a muchas referencias a la vez.
- [Prototipo](../prototipo/): crea objetos clonando; la copia en escritura hace baratos esos clones cuando rara vez se cambian.
- [Peso ligero](../peso-ligero/): también comparte estado entre muchos dueños, pero el estado compartido es intrínseco y nunca cambia en absoluto.
- [Inicialización diferida](../inicialización-diferida/): pospone crear algo hasta el primer uso, como la copia en escritura pospone copiar hasta la primera escritura.

## Referencias y lecturas adicionales

- Wikipedia, «Copy-on-write». <https://en.wikipedia.org/wiki/Copy-on-write>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Trata las colecciones con copia en escritura y la publicación segura.
- Oracle, documentación de la API de Java SE 21, «CopyOnWriteArrayList». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CopyOnWriteArrayList.html>
- Documentación de la biblioteca estándar de Rust, «Cow». <https://doc.rust-lang.org/std/borrow/enum.Cow.html>
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. El tratamiento estándar de las estructuras persistentes con compartición estructural.
- Documentación de Immer. <https://immerjs.github.io/immer/>
- Wikipedia, «Persistent data structure». <https://en.wikipedia.org/wiki/Persistent_data_structure>
- Wikipedia, «fork (system call)». <https://en.wikipedia.org/wiki/Fork_(system_call)>
