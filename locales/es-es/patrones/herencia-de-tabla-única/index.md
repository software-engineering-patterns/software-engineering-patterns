---
title: Herencia de tabla única
slug: herencia-de-tabla-única
category: enterprise-application
kind: pattern
summary: Guarda todas las clases de una jerarquía de herencia en una sola tabla, con una columna por cada campo de cada clase y una columna de tipo que indica qué clase contiene una fila.
aliases:
  - Tabla por jerarquía
  - Single Table Inheritance
  - Table per Hierarchy
  - TPH
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - relational-databases
related:
  - herencia-de-tabla-por-clase
  - herencia-de-tabla-concreta
  - mapeador-de-datos
  - registro-activo
  - campo-de-identidad
  - reemplazar-código-de-tipo-con-subclases
  - diseño-de-tabla-única
  - valor-incrustado
---
# Herencia de tabla única

## Resumen

La herencia de tabla única mapea toda una jerarquía de clases a una sola tabla. La tabla tiene una columna por cada campo de cada clase de la jerarquía, más una columna de tipo (a menudo llamada discriminador) que registra qué clase concreta representa cada fila. Cargar una fila significa leer el tipo, instanciar la subclase correspondiente e ignorar las columnas que no se le aplican.

## También conocido como

Tabla por jerarquía (table per hierarchy, TPH), el nombre que usa Entity Framework Core. La Java Persistence API la llama `InheritanceType.SINGLE_TABLE`, y Rails la llama STI.

## Intención

Representar la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) en una base de datos relacional sin joins ni uniones, para que las consultas y cargas polimórficas sean tan rápidas y simples como una consulta a una sola tabla.

## Problema

Un sistema de facturación permite que los clientes guarden varios métodos de pago. Hay tres tipos: tarjetas (marca, últimos cuatro dígitos, mes y año de vencimiento), cuentas bancarias (nombre del banco, últimos cuatro dígitos de la cuenta, número de ruta bancaria) y carteras digitales (proveedor y correo de la cuenta). El modelo de dominio es una jerarquía natural: un `PaymentMethod` abstracto con un ID, un cliente, un apodo y un indicador de predeterminado, y tres subclases que agregan sus propios campos y su propio comportamiento (una tarjeta puede vencer, una cuenta bancaria necesita verificación, una cartera no necesita ninguna de las dos cosas).

Las bases de datos relacionales no tienen herencia. Y sin embargo la consulta más común es polimórfica: «muéstrame todos los métodos de pago del cliente 81, el predeterminado primero». Cualquier mapeo que elijas debe responder eso rápido, debe permitirte agregar un cuarto tipo el próximo trimestre y debe permitir que las facturas tengan una clave foránea a «un método de pago» sin importar de qué tipo.

Hay tres respuestas clásicas. Puedes darle a cada clase su propia tabla y unirlas con joins ([Herencia de tabla por clase](../herencia-de-tabla-por-clase/)), darle a cada clase concreta una tabla completa y unirlas con union ([Herencia de tabla concreta](../herencia-de-tabla-concreta/)), o poner todo en una sola tabla. Esta entrada es la tercera.

## Contexto y fuerzas

- **Las consultas polimórficas son frecuentes.** Listar todos los métodos de pago de un cliente no debe requerir un join ni una unión entre tres tablas.
- **Las claves foráneas apuntan al tipo base.** Las facturas referencian «un método de pago», así que la clave referenciada debería vivir en un solo lugar.
- **Las subclases difieren en unos cuantos campos.** La mayoría de las columnas son compartidas; cada subclase agrega un puñado.
- **Las jerarquías evolucionan.** Subir o bajar un campo en la jerarquía, o agregar una subclase, no debería requerir reestructurar varias tablas.
- **La base de datos todavía debería proteger los datos.** Una fila de tarjeta sin fecha de vencimiento es un bug, aunque las filas de banco nunca tengan una.
- **Las filas anchas y dispersas desperdician espacio y atención.** Cada fila lleva columnas nulas de todas las demás subclases.

## Solución

Crea una sola tabla para toda la jerarquía. Dale:

- las columnas de la clase base (`id`, `customer_id`, `nickname`, `is_default`);
- las columnas de cada subclase, todas admitiendo nulos a nivel de tabla (`card_brand`, `card_last4`, `bank_name`, `wallet_provider`, etcétera);
- una columna de tipo cuyo valor identifica la clase concreta (`'card'`, `'bank_account'`, `'wallet'`).

Al insertar, el mapeador escribe el código de tipo y los campos de la clase concreta, y deja nulas las columnas de las otras subclases. Al cargar, lee el código de tipo y despacha al constructor de la subclase correcta. Una consulta polimórfica es un `SELECT` simple; una consulta para una subclase agrega `WHERE type = 'card'`.

Como un `NOT NULL` a nivel de tabla no puede expresar «obligatorio solo para tarjetas», recupera la integridad con restricciones check basadas en la columna de tipo. Eso convierte la mayor parte de la debilidad de «todo admite nulos» en una regla de esquema que hace cumplir la base de datos.

Participantes:

- **La jerarquía**: una clase base abstracta y sus subclases concretas.
- **La tabla**, con las columnas base, las columnas de las subclases y la columna de tipo.
- **El mapeador** (o un mapeador por clase que comparten un [Mapeador de datos](../mapeador-de-datos/) base), que escribe el código de tipo y despacha según él al cargar.

## Estructura

```mermaid
classDiagram
  class PaymentMethod {
    <<abstract>>
    +id
    +customerId
    +nickname
    +isDefault
  }
  class Card {
    +brand
    +last4
    +expMonth
    +expYear
  }
  class BankAccount {
    +bankName
    +last4
    +routingNumber
  }
  class Wallet {
    +provider
    +email
  }
  PaymentMethod <|-- Card
  PaymentMethod <|-- BankAccount
  PaymentMethod <|-- Wallet
  class payment_methods {
    <<table>>
    id, customer_id, nickname, is_default
    type
    card_brand, card_last4, card_exp_month, card_exp_year
    bank_name, bank_last4, bank_routing_number
    wallet_provider, wallet_email
  }
  PaymentMethod ..> payment_methods : all rows
```

Cuatro clases, una tabla. Cada fila llena las columnas base y el grupo de columnas de una subclase; el valor de `type` indica cuál grupo. Ponerles prefijo a las columnas de las subclases (`card_`, `bank_`) evita choques cuando dos subclases tienen un campo con el mismo nombre, como `last4`.

## Ejemplo

El código de tipo se asocia a un constructor mediante un objeto de registro, así que agregar una subclase significa agregar una entrada. Cada subclase sabe escribir sus propias columnas.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type PaymentMethodRow = {
  id: string;
  customer_id: string;
  nickname: string;
  is_default: boolean;
  type: "card" | "bank_account" | "wallet";
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  bank_name: string | null;
  bank_last4: string | null;
  bank_routing_number: string | null;
  wallet_provider: string | null;
  wallet_email: string | null;
};

type Base = Pick<PaymentMethodRow, "id" | "customer_id" | "nickname" | "is_default">;
type Columns = Partial<Omit<PaymentMethodRow, keyof Base>>;

abstract class PaymentMethod {
  constructor(
    readonly id: string,
    readonly customerId: string,
    public nickname: string,
    public isDefault: boolean,
  ) {}
  abstract readonly type: PaymentMethodRow["type"];
  abstract isUsable(today: Date): boolean;
  abstract label(): string;
  abstract columns(): Columns;
}

class Card extends PaymentMethod {
  readonly type = "card";
  constructor(base: Base, readonly brand: string, readonly last4: string, readonly expMonth: number, readonly expYear: number) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(today: Date): boolean {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth() + 1;
    return this.expYear > y || (this.expYear === y && this.expMonth >= m);
  }
  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }
  columns(): Columns {
    return { card_brand: this.brand, card_last4: this.last4, card_exp_month: this.expMonth, card_exp_year: this.expYear };
  }
}

class BankAccount extends PaymentMethod {
  readonly type = "bank_account";
  constructor(base: Base, readonly bankName: string, readonly last4: string, readonly routingNumber: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.bankName} account ending ${this.last4}`;
  }
  columns(): Columns {
    return { bank_name: this.bankName, bank_last4: this.last4, bank_routing_number: this.routingNumber };
  }
}

class Wallet extends PaymentMethod {
  readonly type = "wallet";
  constructor(base: Base, readonly provider: string, readonly email: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.provider} (${this.email})`;
  }
  columns(): Columns {
    return { wallet_provider: this.provider, wallet_email: this.email };
  }
}

// The discriminator registry: one entry per concrete class.
const loaders: { [K in PaymentMethodRow["type"]]: (r: PaymentMethodRow) => PaymentMethod } = {
  card: (r) => new Card(r, r.card_brand!, r.card_last4!, r.card_exp_month!, r.card_exp_year!),
  bank_account: (r) => new BankAccount(r, r.bank_name!, r.bank_last4!, r.bank_routing_number!),
  wallet: (r) => new Wallet(r, r.wallet_provider!, r.wallet_email!),
};

const SUBCLASS_COLUMNS = [
  "card_brand", "card_last4", "card_exp_month", "card_exp_year",
  "bank_name", "bank_last4", "bank_routing_number",
  "wallet_provider", "wallet_email",
] as const;

class PaymentMethodMapper {
  constructor(private readonly db: Sql) {}

  // Polymorphic query: one table, no joins, no unions.
  async findForCustomer(customerId: string): Promise<PaymentMethod[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      "SELECT * FROM payment_methods WHERE customer_id = $1 ORDER BY is_default DESC, nickname",
      [customerId],
    );
    return rows.map((r) => loaders[r.type](r));
  }

  // Subclass query: same table, filtered by the type column.
  async findCardsExpiringBy(year: number, month: number): Promise<Card[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      `SELECT * FROM payment_methods
        WHERE type = 'card' AND (card_exp_year, card_exp_month) <= ($1, $2)`,
      [year, month],
    );
    return rows.map((r) => loaders.card(r) as Card);
  }

  async insert(pm: PaymentMethod): Promise<void> {
    const own = pm.columns();
    // Write every subclass column, null where it does not apply to this type.
    const values = SUBCLASS_COLUMNS.map((c) => own[c] ?? null);
    const placeholders = SUBCLASS_COLUMNS.map((_, i) => `$${i + 6}`).join(", ");
    await this.db.query(
      `INSERT INTO payment_methods (id, customer_id, nickname, is_default, type, ${SUBCLASS_COLUMNS.join(", ")})
       VALUES ($1, $2, $3, $4, $5, ${placeholders})`,
      [pm.id, pm.customerId, pm.nickname, pm.isDefault, pm.type, ...values],
    );
  }
}

// Usage: pick the payment method to charge for a renewal.
export async function chooseRenewalMethod(db: Sql, customerId: string, today = new Date()): Promise<string> {
  const methods = await new PaymentMethodMapper(db).findForCustomer(customerId);
  const usable = methods.filter((m) => m.isUsable(today)); // polymorphic behavior
  if (usable.length === 0) throw new Error("no usable payment method on file");
  return usable[0].label();
}
```

El esquema lleva la integridad que pierden las columnas que admiten nulos:

```sql
ALTER TABLE payment_methods ADD CONSTRAINT payment_method_shape CHECK (
  (type = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL
     AND card_exp_month BETWEEN 1 AND 12 AND card_exp_year IS NOT NULL)
  OR (type = 'bank_account' AND bank_name IS NOT NULL AND bank_last4 IS NOT NULL
     AND bank_routing_number IS NOT NULL)
  OR (type = 'wallet' AND wallet_provider IS NOT NULL AND wallet_email IS NOT NULL)
);
```

Las aserciones de no nulo (`!`) en los cargadores se justifican por esa restricción: la base de datos garantiza que una fila `card` tiene sus columnas de tarjeta. Sin la restricción, esas aserciones serían puro optimismo.

## Cuándo usarlo

- La jerarquía es poco profunda y las subclases agregan solo unos cuantos campos cada una, así que la tabla no se vuelve absurdamente ancha.
- Dominan las consultas polimórficas («todos los métodos de pago», «todas las cuentas»), y quieres que sean lecturas de una sola tabla.
- Otras tablas necesitan una clave foránea al tipo base, y quieres que esa clave apunte a una sola tabla.
- La jerarquía cambia a menudo (campos que se mueven entre clases, subclases nuevas) y quieres que esos cambios sean adiciones de columnas, no reestructuraciones de tablas.
- Usas un framework de [Registro activo](../registro-activo/) como Rails, donde la herencia de tabla única es el camino integrado y bien transitado.

## Cuándo no usarlo

- Las subclases tienen muchos campos propios, así que las filas serían en su mayoría nulos y la tabla cargaría docenas de columnas irrelevantes para cualquier fila. [Herencia de tabla por clase](../herencia-de-tabla-por-clase/) las normaliza en una tabla por clase.
- Las subclases se consultan casi siempre por separado y rara vez juntas. [Herencia de tabla concreta](../herencia-de-tabla-concreta/) le da a cada una una tabla limpia y totalmente restringida.
- Tu base de datos no puede expresar restricciones check por tipo y los datos son importantes. Las columnas que admiten nulos sin verificaciones de forma invitan a filas corruptas.
- Distintas subclases tienen volúmenes de escritura o reglas de retención muy diferentes. Una sola tabla les impone a todas una misma estrategia de almacenamiento, indexación y particionamiento.
- Estás diseñando un esquema NoSQL de clave-valor que guarda muchos tipos de entidades en una tabla por razones de patrones de acceso. Eso es [Diseño de tabla única](../diseño-de-tabla-única/), una técnica distinta con un nombre parecido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola tabla: sin joins para cargar un objeto, sin uniones para las consultas polimórficas. | Las columnas de las subclases deben admitir nulos, así que un `NOT NULL` simple no puede protegerlas. |
| Las claves foráneas al tipo base apuntan a una sola tabla. | Las filas son anchas y dispersas, lo que desperdicia algo de espacio y hace la tabla más difícil de leer. |
| Mover campos dentro de la jerarquía no requiere migrar datos entre tablas. | Todas las subclases comparten un mismo conjunto de índices, bloqueos y configuración de almacenamiento. |
| El mapeo más simple de implementar y de depurar con SQL. | Hay que evitar con prefijos los choques de nombres de columnas entre subclases. |
| La mayoría de los ORMs lo admiten de fábrica. | La tabla solo puede crecer; eliminar una subclase deja columnas atrás a menos que hagas limpieza. |

La tensión central es la velocidad y la simplicidad contra la precisión del esquema. La herencia de tabla única hace que cada lectura sea de una sola tabla y mantiene trivial el mapeador, y a cambio renuncia a la capacidad de la base de datos de decir «esta columna es obligatoria» de la forma directa. Las restricciones check por tipo recuperan la mayor parte de esa precisión. Cuando la jerarquía se vuelve profunda o las subclases divergen tanto que la mayor parte de cada fila es nula, el balance se invierte y un mapeo de varias tablas empieza a valer sus joins.

## Notas de implementación

- **Elige con cuidado los códigos de tipo.** Guarda códigos estables (`card`) en lugar de nombres de clase (`CardPaymentMethod`). Rails guarda por defecto el nombre de la clase, lo que convierte renombrar una clase en una migración de datos.
- **Indexa la columna de tipo con sus acompañantes habituales.** Un índice compuesto como `(type, card_exp_year, card_exp_month)` o un índice parcial sobre `WHERE type = 'card'` sirve bien a las consultas por subclase.
- **Escribe restricciones check por tipo.** Son la principal defensa contra las filas corruptas; genéralas a partir de los metadatos del mapeo si la jerarquía es grande.
- **Gestiona explícitamente los códigos de tipo desconocidos.** Un cargador que encuentra un código que no reconoce (de un despliegue más nuevo, por ejemplo) debería fallar con un error claro, no instanciar la clase base.
- **Mezcla estrategias cuando haga falta.** Algunos ORMs permiten que una jerarquía use una sola tabla para la mayoría de las subclases y una tabla secundaria para una con muchos campos.
- **¿Vienes de un campo de código de tipo?** Si la tabla ya tiene una columna `type` y el código está lleno de switches sobre ella, aplica [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/) en memoria y conserva este mapeo en disco.

## Usos conocidos

- Active Record de Ruby on Rails usa automáticamente la herencia de tabla única cuando la tabla de un modelo tiene una columna `type`.
- La Java Persistence API admite `@Inheritance(strategy = InheritanceType.SINGLE_TABLE)` con `@DiscriminatorColumn`; es la estrategia por defecto, y Hibernate y EclipseLink la implementan.
- Entity Framework Core mapea las jerarquías por defecto con tabla por jerarquía, usando una columna `Discriminator`.
- Doctrine ORM para PHP ofrece herencia de tabla única con un mapa de discriminadores.

## Patrones relacionados

- [Herencia de tabla por clase](../herencia-de-tabla-por-clase/): una tabla por clase, unidas con joins al cargar; normalizada pero más lenta para las lecturas polimórficas.
- [Herencia de tabla concreta](../herencia-de-tabla-concreta/): una tabla por clase concreta, unidas con union para las lecturas polimórficas; sin nulos pero con columnas base duplicadas.
- [Mapeador de datos](../mapeador-de-datos/): el mapeador despacha según el código de tipo para construir la subclase correcta.
- [Registro activo](../registro-activo/): los frameworks construidos sobre él suelen usar este mapeo para la herencia.
- [Campo de identidad](../campo-de-identidad/): la jerarquía comparte un solo espacio de claves porque todas las filas viven en una tabla.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): la refactorización en memoria que suele acompañar a este mapeo.
- [Diseño de tabla única](../diseño-de-tabla-única/): una técnica de modelado NoSQL que comparte el nombre pero no el propósito.
- [Valor incrustado](../valor-incrustado/): otra forma de meter datos estructurados en una fila, para valores en lugar de subclases.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón, junto con Class Table Inheritance y Concrete Table Inheritance. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Single Table Inheritance», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/singleTableInheritance.html>
- Scott W. Ambler, «Mapping Objects to Relational Databases: O/R Mapping In Detail», Agile Data. Compara las estrategias de mapeo de herencia. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, «Inheritance», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Ruby on Rails API, «ActiveRecord::Inheritance». <https://api.rubyonrails.org/classes/ActiveRecord/Inheritance.html>
- Hibernate ORM User Guide, «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Christian Bauer, Gavin King y Gary Gregory, *Java Persistence with Hibernate*, 2.ª edición, Manning, 2015. <https://www.manning.com/books/java-persistence-with-hibernate-second-edition>
- Wikipedia, «Single Table Inheritance». <https://en.wikipedia.org/wiki/Single_Table_Inheritance>
