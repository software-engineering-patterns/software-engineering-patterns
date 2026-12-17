---
title: Principio de responsabilidad única
slug: principio-de-responsabilidad-única
category: principles
kind: principle
summary: Junta el código que cambia por la misma razón y separa el código que cambia por razones distintas, para que cada módulo responda a un solo grupo de interesados.
aliases:
  - SRP
  - Single Responsibility Principle
tags:
  - solid
  - cohesion
  - object-oriented-design
  - modularity
related:
  - separación-de-responsabilidades
  - alta-cohesión
  - principio-de-segregación-de-interfaces
  - principio-de-cierre-común
  - cambio-divergente
  - objeto-dios
  - extraer-clase
  - cirugía-de-escopeta
---
# Principio de responsabilidad única

## Resumen

El Principio de responsabilidad única (SRP, por sus siglas en inglés) dice que un módulo debería tener una sola razón para cambiar. En la práctica eso significa que un solo grupo de personas, con un solo conjunto de necesidades, debería ser la fuente de las solicitudes de cambio para una pieza de código dada. Cuando dos grupos con prioridades distintas comparten una clase, un cambio para uno de ellos puede romper en silencio al otro, y el SRP te dice que separes esas partes.

## Enunciado

La formulación original de Robert C. Martin, de *Agile Software Development: Principles, Patterns, and Practices* (2002), es:

> A class should have only one reason to change. (Una clase debería tener una sola razón para cambiar.)

Como «razón para cambiar» resultó escurridizo, Martin lo reformuló en *Clean Architecture* (2017) en términos de personas:

> A module should be responsible to one, and only one, actor. (Un módulo debería responder ante uno, y solo un, actor.)

Un actor aquí es un rol, un grupo de personas usuarias o interesadas que quieren que el sistema cambie de la misma manera: el equipo de finanzas, el almacén, la oficina de cumplimiento normativo, los administradores de bases de datos. El principio es la «S» del acrónimo SOLID.

## Origen

La idea es más antigua que su nombre. En los años setenta, Larry Constantine, Edward Yourdon, Tom DeMarco y Meilir Page-Jones describieron la [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) como la relación funcional entre los elementos dentro de un módulo, y sostuvieron que los módulos muy cohesivos son más fáciles de entender y cambiar. David Parnas hizo un argumento relacionado en su artículo de 1972 «On the Criteria To Be Used in Decomposing Systems into Modules»: descompón un sistema en torno a las decisiones de diseño que probablemente cambien, y oculta cada decisión dentro de un módulo.

Martin le dio a este grupo de ideas un nombre y una prueba más afilada, y lo publicó como uno de sus principios del diseño orientado a objetos, de la forma más completa en *Agile Software Development* en 2002. Martin reconoce explícitamente a DeMarco y a Page-Jones y describe el SRP como su reformulación de la cohesión en términos de las fuerzas que hacen que un módulo cambie. Hacia 2004, Michael Feathers notó que cinco de los principios de Martin formaban SOLID, y el acrónimo se quedó. En una entrada de blog de 2014, «The Single Responsibility Principle», Martin rechazó la lectura común «una clase debería hacer una sola cosa» y ató el principio a las personas que piden los cambios, lo que llevó a la redacción basada en actores de *Clean Architecture*.

## Explicación

La mala lectura más común es «cada clase debería hacer una sola cosa». Esa lectura lleva a clases tan pequeñas que cada una casi no hace nada, y a diseños donde tienes que abrir doce archivos para seguir una funcionalidad. «Haz una sola cosa» es un buen consejo para las funciones, y es una regla distinta.

El SRP trata del cambio, y el cambio viene de las personas. Pregunta: ¿quién me pediría cambiar este código? Si la respuesta es «el equipo de finanzas cuando cambian las reglas de impuestos» y también «marketing cuando cambia la imagen del correo de la factura» y también «operaciones cuando migramos de base de datos», entonces este módulo tiene tres razones para cambiar. Cada uno de esos grupos trabaja con su propio calendario, con sus propias prioridades, y ninguno sabe de los otros.

El peligro es el acoplamiento accidental. Supón que una clase `Invoice` calcula los totales para finanzas y también renderiza el correo HTML para marketing, y ambos comparten un auxiliar privado que redondea los importes. Marketing pide que los importes se muestren sin ceros a la derecha, alguien del equipo ajusta el auxiliar compartido, y ahora los totales que se envían al sistema contable se redondean de otra manera. Nadie en finanzas pidió nada, y nadie en finanzas revisó el cambio. Ese es el fallo que el SRP evita.

El segundo coste es la presión de los merges. Cuando dos equipos editan el mismo archivo por razones sin relación, chocan en el control de versiones, en la revisión de código y en el despliegue. El código que cambia por razones distintas debería vivir en lugares distintos para que esos cambios sigan siendo independientes.

Visto así, el SRP es la forma a nivel de módulo de un patrón que aparece en todas las escalas. A nivel de función es «haz una sola cosa». A nivel de clase es el SRP. A nivel de paquete es el [Principio de cierre común](../principio-de-cierre-común/): las clases que cambian juntas van juntas. A nivel de arquitectura es el impulso de trazar las fronteras de los servicios y de los [contextos delimitados](../contexto-delimitado/) en torno a las capacidades del negocio.

## Ejemplo

Aquí hay una clase de facturación de pedidos de una tienda en línea. Parece ordenada, y cada método trata de facturas.

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number; // for example 0.2 for 20%
}

interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  items: LineItem[];
  placedAt: Date;
}

interface SqlClient {
  query(sql: string, params: unknown[]): Promise<void>;
}

// Before: one class, three actors.
export class InvoiceService {
  constructor(private readonly db: SqlClient) {}

  // Finance: tax and totals.
  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => {
      const net = item.quantity * item.unitPriceCents;
      return sum + this.round(net * (1 + item.taxRate));
    }, 0);
  }

  // Marketing: the customer-facing email.
  renderEmail(order: Order): string {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.round(i.unitPriceCents) / 100}</td></tr>`)
      .join("");
    return `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
      <p>Total: ${this.totalCents(order) / 100}</p>`;
  }

  // Operations: storage layout.
  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [order.id, this.totalCents(order), order.placedAt],
    );
  }

  // Shared by all three. A change for one actor affects the others.
  private round(cents: number): number {
    return Math.round(cents);
  }
}
```

Tres grupos pueden pedir cambios aquí: finanzas (reglas de impuestos, modo de redondeo), marketing (diseño y redacción del correo) y operaciones (esquema, motor de almacenamiento). El auxiliar compartido `round` es la trampa.

Después de aplicar el SRP, cada actor recibe su propio módulo, y un coordinador delgado los conecta.

```typescript
// Finance owns this. Rounding rules live here and nowhere else.
export class InvoiceCalculator {
  lineTotalCents(item: LineItem): number {
    const net = item.quantity * item.unitPriceCents;
    return Math.round(net * (1 + item.taxRate)); // round half up, per line
  }

  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => sum + this.lineTotalCents(item), 0);
  }
}

// Marketing owns this. It formats numbers it is given and computes nothing.
export class InvoiceEmailRenderer {
  private readonly money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  render(order: Order, totalCents: number): { subject: string; html: string } {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.money.format(i.unitPriceCents / 100)}</td></tr>`)
      .join("");
    return {
      subject: `Your order ${order.id}`,
      html: `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
        <p>Total: ${this.money.format(totalCents / 100)}</p>`,
    };
  }
}

// Operations owns this. Schema changes stop here.
export class InvoiceRepository {
  constructor(private readonly db: SqlClient) {}

  async save(orderId: string, totalCents: number, issuedAt: Date): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [orderId, totalCents, issuedAt],
    );
  }
}

interface Mailer {
  send(to: string, subject: string, html: string): Promise<void>;
}

// The use case: coordinates, owns no business rule of its own.
export class IssueInvoice {
  constructor(
    private readonly calculator: InvoiceCalculator,
    private readonly renderer: InvoiceEmailRenderer,
    private readonly repository: InvoiceRepository,
    private readonly mailer: Mailer,
  ) {}

  async execute(order: Order): Promise<void> {
    const total = this.calculator.totalCents(order);
    await this.repository.save(order.id, total, order.placedAt);
    const email = this.renderer.render(order, total);
    await this.mailer.send(order.customerEmail, email.subject, email.html);
  }
}
```

Y en uso:

```typescript
declare const db: SqlClient;
declare const mailer: Mailer;
declare const order: Order;

const issueInvoice = new IssueInvoice(
  new InvoiceCalculator(),
  new InvoiceEmailRenderer(),
  new InvoiceRepository(db),
  mailer,
);
await issueInvoice.execute(order);
```

Ahora, cuando marketing quiere un diseño de correo nuevo, el diff toca solo `InvoiceEmailRenderer`, finanzas no necesita revisarlo y los totales contables no pueden cambiar por accidente. Cuando finanzas cambia al redondeo bancario, el correo toma automáticamente el total nuevo porque recibe el total en lugar de calcularlo. Fíjate en que el resultado tiene cuatro clases pequeñas, no catorce: la división sigue a los actores, no a cada verbo del original.

## Cuándo usarlo

- Una clase o un módulo lo editan personas distintas por razones sin relación, y esas ediciones chocan en las revisiones o en los merges.
- Un cambio que pidió un equipo ha roto un comportamiento del que depende otro equipo, sobre todo a través de un auxiliar privado compartido.
- Una clase mezcla reglas de negocio con preocupaciones de presentación, persistencia o transporte, así que probar una regla requiere una base de datos o un servidor HTTP.
- Te descubres escribiendo mensajes de commit como «actualiza el redondeo de impuestos y corrige una errata del correo» para el mismo archivo semana tras semana.
- Estás diseñando un módulo nuevo y ya puedes nombrar dos actores con calendarios de cambio distintos.

## Cuándo no usarlo

- El código es pequeño, estable y tiene una sola fuente realista de cambio. Dividirlo agrega archivos e indirección sin recompensa.
- Todavía no puedes nombrar a los actores, por ejemplo en un prototipo temprano o en un [Spike](../spike/). Espera a que las solicitudes de cambio reales revelen las costuras.
- Las «responsabilidades» que quieres separar siempre cambian juntas. Separarlas produce [Cirugía de escopeta](../cirugía-de-escopeta/), donde cada cambio toca varios archivos.
- La división dispersaría una sola regla de negocio entre módulos solo para que cada clase sea más corta.
- Scripts, migraciones de una sola vez y código de pegamento que se borrará después de usarse.

## Cómo aplicar el principio

1. **Lista los actores.** Para un módulo que te parezca sospechoso, anota quién ha pedido cambios en el último año, a partir del historial del control de versiones o del gestor de incidencias. Agrupa las solicitudes por rol.
2. **Mapea el código a los actores.** Marca cada método o campo con el actor al que le importa. Los auxiliares privados compartidos que usa más de un actor son los puntos de peligro.
3. **Separa los datos del comportamiento si hace falta.** Una forma común es una estructura de datos simple (el `Order`) que se pasa a varias clases pequeñas, cada una de un actor. Martin llama [Fachada](../fachada/) a una clase coordinadora sobre ellas; la clase de caso de uso de arriba desempeña ese papel.
4. **Duplica los auxiliares compartidos cuando los actores difieren.** Si finanzas y marketing «redondean» los dos, dale a cada uno su propio redondeo. Esto parece una violación de [No te repitas](../no-te-repitas/), y no lo es: los dos redondeos representan conocimiento distinto que hoy resulta compartir una línea de código.
5. **Usa refactorizaciones, no reescrituras.** [Extraer clase](../extraer-clase/), [Mover función](../mover-función/) y [Dividir fase](../dividir-fase/) hacen la mayor parte del trabajo en pasos pequeños y seguros bajo pruebas.
6. **Vigila los síntomas.** El [Cambio divergente](../cambio-divergente/) (un módulo cambiado por muchas razones) dice que tienes muy poca separación. La Cirugía de escopeta (una razón cambia muchos módulos) dice que dividiste de más o por la línea equivocada.

## Mal uso y límites

El principio es fácil de citar y difícil de aplicar, porque «responsabilidad» y «razón para cambiar» dependen de un juicio sobre el futuro.

- **Atomización.** Tratar el SRP como «un método por clase» produce un bosque de clases e interfaces diminutas, cada una trivialmente simple, con el comportamiento real escondido en el cableado entre ellas. Cambias una cosa grande que puedes leer por cincuenta cosas pequeñas que no puedes tener en la cabeza.
- **Dividir solo por capa técnica.** Mover cada sentencia SQL a un repositorio y cada cadena a un formateador a veces es correcto, pero no es automáticamente el SRP. Si el único actor es un equipo de producto, un solo módulo bien organizado puede ser el mejor diseño.
- **Adivinar a los actores.** La separación especulativa para un cambio que nunca llega es una forma de [Generalidad especulativa](../generalidad-especulativa/). Prefiere dividir cuando el segundo actor de verdad aparezca.
- **Ignorar la cohesión dentro de una responsabilidad.** El SRP te dice qué separar. No te dice cómo mantener coherente cada pieza; la [Alta cohesión](../alta-cohesión/) y el [Experto en información](../experto-en-información/) ayudan ahí.
- **Confundirlo con las otras letras de SOLID.** El SRP trata de las razones de un módulo para cambiar. El [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/) trata de lo que ven los clientes; una clase puede servir a un solo actor y aun así exponer una interfaz demasiado amplia para algunos de sus clientes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios para un interesado no pueden romper en silencio a otro | Más módulos, archivos y parámetros de constructor que recorrer |
| Unidades más pequeñas que son más fáciles de probar de forma aislada | El comportamiento queda repartido; seguir una funcionalidad significa saltar entre archivos |
| Menos conflictos de merge entre equipos | Requiere un juicio sobre el cambio futuro que puede estar equivocado |
| Propiedad clara, que corresponde bien con las fronteras de los equipos | Aplicarlo de más crea indirección sin beneficio |
| Las reglas de negocio separadas de la E/S son reutilizables y portables | A veces requiere una duplicación deliberada que a quienes revisan les parece incorrecta |

La tensión central está entre la localidad y el aislamiento. Mantener junto el código relacionado lo hace fácil de leer y cambiar cuando una sola persona es dueña de todo. Separarlo por actor lo hace seguro de cambiar cuando lo tocan varias personas con metas distintas. Deja que decida la historia real de cambios: la primera vez que las solicitudes de dos actores choquen en una clase, divídela por esa línea, y deja lo demás en paz.

## Patrones relacionados

- [Separación de responsabilidades](../separación-de-responsabilidades/): la idea más amplia; el SRP es una prueba específica de dónde trazar la línea, basada en quién pide el cambio.
- [Alta cohesión](../alta-cohesión/): la contraparte de GRASP, enfocada en mantener juntas las responsabilidades relacionadas.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): aplica una división parecida desde el lado del cliente, a las interfaces que expone un módulo.
- [Principio de cierre común](../principio-de-cierre-común/): el SRP a nivel de paquete o de componente.
- [Cambio divergente](../cambio-divergente/): el code smell que señala una violación del SRP.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el smell opuesto, a menudo causado por dividir de más.
- [Objeto dios](../objeto-dios/): el antipatrón en el extremo de ignorar el SRP.
- [Extraer clase](../extraer-clase/): la principal refactorización para corregir una violación.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): las responsabilidades bien separadas son más fáciles de extender sin modificación.

## Referencias y lecturas adicionales

- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. El capítulo sobre el SRP es el enunciado original en forma de libro. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 7, «SRP: The Single Responsibility Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, «The Single Responsibility Principle», The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- Robert C. Martin, «The Principles of OOD», butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM* 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Tom DeMarco, *Structured Analysis and System Specification*, Yourdon Press, 1978.
- Meilir Page-Jones, *The Practical Guide to Structured Systems Design*, Yourdon Press, 1980.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Divergent Change, Shotgun Surgery y Extract Class. <https://martinfowler.com/books/refactoring.html>
- Microsoft, «Architectural principles», guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia, «Single-responsibility principle». <https://en.wikipedia.org/wiki/Single-responsibility_principle>
