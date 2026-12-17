---
title: Cambiar valor a referencia
slug: cambiar-valor-a-referencia
category: refactorings
kind: refactoring
summary: Cuando muchas copias de un objeto de datos en realidad representan una sola cosa del mundo real, reemplaza las copias con referencias a una única instancia compartida que se obtiene de un repositorio.
aliases:
  - Change Value to Reference
tags:
  - refactoring
  - identity
  - data
  - repository
related:
  - cambiar-referencia-a-valor
  - entidad
  - repositorio
  - mapa-de-identidad
  - objeto-de-valor
  - registro
  - peso-ligero
  - datos-globales
---
# Cambiar valor a referencia

## Resumen

Cambiar valor a referencia reemplaza varias copias del mismo objeto lógico con una sola instancia compartida. En lugar de que cada pedido construya su propio objeto `Customer` a partir de los datos del cliente, cada pedido le pide a un repositorio «el cliente C-17» y recibe de vuelta el mismo objeto. Una actualización a ese cliente entonces es visible en todos los lugares donde se usa, porque solo hay uno. Es la inversa de [Cambiar referencia a valor](../cambiar-referencia-a-valor/), y Martin Fowler describe las dos en el capítulo sobre organizar datos de *Refactoring*.

## Motivación

Una estructura de datos a menudo contiene varios registros que se refieren a la misma cosa lógica. Diez pedidos hechos por el mismo cliente cargan cada uno datos del cliente. Puedes representar a ese cliente de dos formas. Cada pedido puede guardar su propia copia, como un valor. O cada pedido puede apuntar a un solo objeto de cliente compartido, como una referencia.

Las copias están perfectamente bien mientras los datos nunca cambien, o mientras los cambios nunca necesiten propagarse. En el momento en que necesitas actualizar los datos compartidos, las copias se convierten en un problema de consistencia. Tienes que encontrar cada copia y actualizar cada una, y si se te pasa una, distintas partes del programa no se ponen de acuerdo sobre el mismo cliente. Un pedido dice que el cliente está en el nivel oro con envío gratis; otro pedido del mismo cliente, cargado por otro camino de código, todavía dice bronce.

La regla práctica de Fowler es cambiar a una referencia cuando necesitas actualizar datos compartidos y las copias se están convirtiendo en una carga. Detrás de esa regla hay una pregunta de modelado: ¿este objeto tiene [identidad](https://en.wikipedia.org/wiki/Identity_(object-oriented_programming))? Un cliente con un ID, una cuenta, un producto en un catálogo o una ubicación en un almacén existe de forma independiente de los pedidos que lo mencionan. En términos del [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design) es una [Entidad](../entidad/), y el código debería representarla con un objeto por identidad.

Señales típicas:

- Objetos construidos a partir de los mismos datos de origen en varios lugares, que terminan cada uno como una instancia aparte con el mismo ID.
- Código de actualización que recorre una colección buscando «cada copia del cliente C-17» para cambiarlas todas.
- Bugs donde dos pantallas o informes muestran atributos distintos para la misma cosa.
- Comparaciones por ID (`a.id === b.id`) por todas partes, porque la comparación por identidad (`a === b`) daría la respuesta equivocada.
- Presión de memoria por miles de copias idénticas de un objeto grande, aunque eso solo suele resolverse mejor con un [Peso ligero](../peso-ligero/).

## Mecánica

1. **Crea un [Repositorio](../repositorio/) para las instancias del objeto relacionado, si todavía no existe.** En su forma más simple, es un mapa en memoria de ID a instancia, con una forma de registrar una instancia y una forma de buscarla. Decide cómo se llega a él: pasado como dependencia (lo preferido) o como un singleton a nivel de módulo.
2. **Asegúrate de que el constructor del objeto anfitrión tenga una forma de buscar la instancia correcta.** El anfitrión normalmente ya conoce el ID del objeto relacionado, así que le puede preguntar al repositorio en lugar de construir uno nuevo.
3. **Cambia los constructores del objeto anfitrión para que usen el repositorio para obtener el objeto relacionado.** Ejecuta las pruebas después de cada cambio.
4. **Carga o registra las instancias compartidas antes de crear a los anfitriones,** o haz que el repositorio las cree en la primera solicitud. Haz explícita esa política; la creación silenciosa puede esconder errores de escritura en los IDs.
5. **Reemplaza los bucles de actualización** que cambiaban cada copia con una sola actualización a la instancia compartida. Ejecuta las pruebas y haz commit.

El paso que la gente se salta es decidir el tiempo de vida del repositorio. Un mapa en memoria que nunca se limpia guarda cada instancia para siempre, lo que es una fuga de memoria en un servidor de larga duración. Limita el repositorio a una solicitud, un trabajo por lotes o una unidad de trabajo, o usa una política de desalojo.

## Ejemplo

Un servicio de facturación de suscripciones carga un lote de facturas de una exportación JSON. Cada registro de factura incluye el ID del cliente y algunos atributos del cliente, y cada `Invoice` construye su propio `Customer`.

```typescript
interface InvoiceRecord {
  invoiceId: string;
  amountCents: number;
  customer: { id: string; name: string; discountRate: number };
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    public discountRate: number,
  ) {}
}

export class Invoice {
  readonly customer: Customer;

  constructor(readonly id: string, private readonly amountCents: number, customerData: InvoiceRecord["customer"]) {
    this.customer = new Customer(customerData.id, customerData.name, customerData.discountRate);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}

// Usage
const records: InvoiceRecord[] = [
  { invoiceId: "INV-1", amountCents: 10_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-2", amountCents: 25_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-3", amountCents: 8_000, customer: { id: "C-42", name: "Contoso", discountRate: 0 } },
];
const invoices = records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer));

// Account manager grants Northwind a 10% discount for this billing run.
invoices[0].customer.discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 23750, 8000]: INV-2 missed the change
```

Las dos facturas de Northwind guardan dos objetos `Customer` distintos. Actualizar el descuento a través de uno deja al otro desactualizado. La «corrección» obvia es recorrer todas las facturas y actualizar cada cliente con ID `C-17`, lo que funciona hasta que alguien añade un tercer lugar que guarda clientes.

**Paso 1: crea un repositorio.** Mantenlo pequeño y explícito, y pásalo como parámetro en lugar de hacerlo global, para que las pruebas puedan crear uno nuevo.

```typescript
export class CustomerRepository {
  private readonly byId = new Map<string, Customer>();

  register(customer: Customer): Customer {
    const existing = this.byId.get(customer.id);
    if (existing) return existing;
    this.byId.set(customer.id, customer);
    return customer;
  }

  find(id: string): Customer {
    const customer = this.byId.get(id);
    if (!customer) throw new Error(`Unknown customer ${id}`);
    return customer;
  }
}
```

**Pasos 2 y 3: haz que la factura busque a su cliente.** La factura ahora recibe un ID de cliente y el repositorio.

```typescript
export class Invoice {
  readonly customer: Customer;

  constructor(
    readonly id: string,
    private readonly amountCents: number,
    customerId: string,
    customers: CustomerRepository,
  ) {
    this.customer = customers.find(customerId);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}
```

**Paso 4: registra los clientes antes de construir las facturas.** El cargador lo hace una vez por cada cliente distinto. Si dos registros no coinciden sobre los atributos del mismo cliente, este es el lugar para detectarlo, en lugar de dejar que el desacuerdo se filtre al modelo.

```typescript
export function loadInvoices(records: readonly InvoiceRecord[], customers: CustomerRepository): Invoice[] {
  for (const { customer: c } of records) {
    const registered = customers.register(new Customer(c.id, c.name, c.discountRate));
    if (registered.discountRate !== c.discountRate) {
      throw new Error(`Conflicting discount rates for customer ${c.id}`);
    }
  }
  return records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer.id, customers));
}

// Usage
const customers = new CustomerRepository();
const invoices = loadInvoices(records, customers);

customers.find("C-17").discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 22500, 8000]
console.log(invoices[0].customer === invoices[1].customer); // true
```

**Paso 5: quita los bucles de actualización.** Cualquier código que antes recorría las facturas para actualizar cada copia de un cliente ahora hace un solo cambio a través del repositorio.

Hay una alternativa más ligera que vale la pena conocer. En lugar de guardar un objeto `Customer`, la factura podría guardar solo `customerId` y buscar al cliente cada vez que lo necesite. Eso evita la pregunta de cuándo se cargó la instancia compartida, a costa de pasar el repositorio a cada método que necesite datos del cliente. Guardar la referencia, como arriba, es más simple cuando el lote es de vida corta y se carga todo de una vez.

## Cuándo usarlo

- **Cuando varias copias representan la misma cosa del mundo real y necesitas actualizarla.** La actualización debería ocurrir una vez y verse en todas partes.
- **Cuando el objeto tiene una identidad en el dominio,** como un número de cliente, un ID de cuenta o un SKU, y dos instancias con la misma identidad nunca deberían discrepar.
- **Cuando estás escribiendo bucles de actualización que buscan cada copia** de un objeto por ID para mantenerlas sincronizadas.
- **Cuando los informes o las pantallas muestran datos inconsistentes** para la misma entidad porque distintos caminos de código construyeron sus propias copias.
- **Cuando muchas copias grandes e idénticas desperdician memoria** y los objetos son mutables, así que un [Peso ligero](../peso-ligero/) de valores inmutables no es opción.

## Cuándo no usarlo

- **Cuando el objeto es una descripción, no una cosa.** Las cantidades de dinero, las direcciones capturadas en un pedido, los rangos de fechas y las medidas deberían ser valores. Compartirlos como referencias trae de vuelta los bugs de aliasing. Ver [Cambiar referencia a valor](../cambiar-referencia-a-valor/) y [Objeto de valor](../objeto-de-valor/).
- **Cuando necesitas una instantánea.** Una factura normalmente debería registrar la tasa de descuento que aplicaba cuando se emitió, no un enlace vivo a la tasa que haya hoy. En su lugar, copia los atributos relevantes en la factura como valores.
- **Cuando las copias cruzan una frontera de proceso o de servicio.** Dos servicios tienen cada uno su propia copia de los datos del cliente por diseño. Las referencias compartidas no existen a través de una red; usa eventos, un servicio autoritativo o caché con invalidación explícita.
- **Cuando el repositorio se convertiría en un caso escondido de [Datos globales](../datos-globales/).** Un mapa a nivel de módulo que cualquier código puede alcanzar y mutar es un problema nuevo. Si no puedes pasar el repositorio de forma explícita o limitar su tiempo de vida, piénsalo dos veces.
- **Cuando los datos son inmutables.** Si nadie actualiza nunca al cliente durante la ejecución del programa, las copias no pueden discrepar, y la instancia compartida te da poco más que ahorro de memoria.

## Refactorización inversa

[Cambiar referencia a valor](../cambiar-referencia-a-valor/) es la inversa. Úsala cuando el objeto compartido resulta ser datos simples sin una identidad con sentido, y compartirlo causa efectos secundarios sorprendentes en lugar de una propagación útil.

## Patrones relacionados

- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): la refactorización inversa, hacia valores inmutables.
- [Entidad](../entidad/): el concepto del dominio que justifica una referencia; un objeto definido por su identidad.
- [Repositorio](../repositorio/): el objeto parecido a una colección que entrega las instancias compartidas.
- [Mapa de identidad](../mapa-de-identidad/): el patrón de la capa de persistencia que garantiza un objeto en memoria por cada fila de la base de datos, que es esta refactorización aplicada dentro de una capa de acceso a datos.
- [Objeto de valor](../objeto-de-valor/): lo que el objeto debería seguir siendo si no tiene identidad.
- [Registro](../registro/): un objeto conocido para encontrar servicios o instancias compartidos; útil, pero cuida que no se convierta en estado global.
- [Peso ligero](../peso-ligero/): comparte instancias inmutables para ahorrar memoria, un objetivo distinto de compartir estado mutable por consistencia.
- [Datos globales](../datos-globales/): el olor que puede introducir un repositorio descuidado a nivel de toda la aplicación.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 9, «Organizing Data», cubre Change Value to Reference y su inversa. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Change Value to Reference», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/changeValueToReference.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Identity Map y Repository. <https://martinfowler.com/eaaCatalog/identityMap.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 5 sobre entidades y objetos de valor, y el capítulo 6 sobre repositorios. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, «EvansClassification», bliki de martinfowler.com. Un resumen corto de entidades, valores y servicios. <https://martinfowler.com/bliki/EvansClassification.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Flyweight.
- Wikipedia, «Identity (object-oriented programming)». <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
- Wikipedia, «Identity map pattern». <https://en.wikipedia.org/wiki/Identity_map_pattern>
