---
title: Herencia de tabla por clase
slug: herencia-de-tabla-por-clase
category: enterprise-application
kind: pattern
summary: Mapea una jerarquía de herencia a tablas relacionales con una tabla por clase, cada una con solo los campos que declara esa clase, unidas por una clave primaria compartida.
aliases:
  - Tabla por tipo
  - Herencia de tablas unidas
  - Herencia multitabla
  - Class Table Inheritance
  - Table per Type
  - Joined Table Inheritance
  - Multi-Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - herencia-de-tabla-única
  - herencia-de-tabla-concreta
  - mapeador-de-datos
  - campo-de-identidad
  - mapeo-de-clave-foránea
  - mapeo-de-metadatos
  - carga-diferida
---
# Herencia de tabla por clase

## Resumen

La herencia de tabla por clase guarda una jerarquía de herencia en una base de datos relacional dándole a cada clase, abstracta o concreta, su propia tabla. Cada tabla contiene solo las columnas de los campos que declara esa clase, y las filas que forman un objeto comparten la misma clave primaria. Cargar un objeto significa hacer join de las tablas a lo largo de su cadena de herencia, lo que mantiene el esquema limpio y normalizado a costa de joins extra.

## También conocido como

Tabla por tipo (Table per Type, TPT) en Entity Framework, herencia de tablas unidas (Joined Table Inheritance) en Hibernate (`InheritanceType.JOINED`) y SQLAlchemy, y herencia multitabla (Multi-Table Inheritance) en Django.

## Intención

Representar una jerarquía de herencia orientada a objetos en un esquema relacional de modo que las tablas reflejen las clases una a una, cada columna pertenezca exactamente a una clase y la base de datos pueda hacer cumplir las restricciones de cada clase sobre sus propias columnas.

## Problema

Supón que gestionas el área de pagos de una tienda en línea. Cada pago tiene un pedido, un importe, una moneda y una marca de tiempo. Un pago con tarjeta tiene además una red de tarjeta, los últimos cuatro dígitos y un código de autorización. Una transferencia bancaria tiene un IBAN (International Bank Account Number), una referencia de pago y una fecha de liquidación que permanece vacía hasta que llega el dinero. En el código, esta es una jerarquía de [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) de libro de texto: un `Payment` abstracto con `CardPayment` y `BankTransferPayment` debajo.

Las bases de datos relacionales no tienen herencia, así que tienes que elegir una forma. Si pones todo en una tabla ancha (herencia de tabla única), cada fila de transferencia bancaria lleva tres columnas de tarjeta vacías, y viceversa. No puedes declarar `authorization_code NOT NULL`, porque las transferencias no tienen uno, así que la base de datos deja de protegerte y la regla se traslada al código de la aplicación. El equipo de finanzas, que consulta directamente el almacén de datos, tiene que aprender qué columnas tienen sentido para cada valor de `kind`.

Si le das a cada clase concreta su propia tabla completa (herencia de tabla concreta), las columnas compartidas se duplican, y «todos los pagos del pedido 1042» se convierte en un `UNION` entre tablas. Una tabla de reembolsos que quiere una clave foránea a «cualquier pago» no tiene a dónde apuntar.

Quieres que los datos compartidos se guarden una sola vez, que los datos de las subclases se guarden con restricciones reales y que haya un solo lugar donde viva la identidad de cada pago. Ese es el hueco que llena este patrón, una de las caras clásicas del [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## Contexto y fuerzas

- **El esquema debería entenderse por sí solo.** Las personas analistas, las herramientas de informes y otros servicios leen las tablas directamente. Las columnas que no significan nada para la mitad de las filas los confunden.
- **La base de datos debería hacer cumplir las invariantes.** Las restricciones `NOT NULL`, `CHECK` y de clave foránea son baratas, fiables y sobreviven a los bugs de cualquier aplicación.
- **Las consultas sobre toda la jerarquía son comunes.** «Total pagado por este pedido» o «todos los pagos de ayer» no deberían necesitar conocer cada subclase.
- **Otras tablas necesitan referenciar el tipo base.** Los reembolsos, las disputas y los asientos contables apuntan a «un pago», no específicamente a un pago con tarjeta.
- **Los joins cuestan algo.** Cada nivel de la jerarquía agrega un join a las cargas, y una inserción en varias tablas por objeto.
- **Las jerarquías cambian.** Agregar un tipo de pago con cartera digital o subir un campo a la superclase no debería requerir reescribir tablas no relacionadas.

## Solución

Crea una tabla por cada clase de la jerarquía. La tabla raíz contiene los campos de la clase raíz más la clave primaria. Cada tabla de subclase contiene solo los campos que esa subclase agrega, y su clave primaria es también una clave foránea a la clave primaria de la tabla padre. Así, un objeto se reparte en una fila de cada tabla a lo largo de su camino de herencia, y todas esas filas comparten el mismo valor de clave.

Para cargar un objeto, haces join desde la tabla raíz hacia abajo. Para saber qué subclase construir, guardas un código de tipo en la tabla raíz o sondeas las tablas de subclase con outer joins y ves cuál tiene una fila. Un código de tipo es más barato y más explícito; sondear evita datos redundantes, pero se vuelve más caro con cada subclase.

Los participantes son:

- **Tabla raíz**: una fila por objeto de cualquier tipo. Es dueña de la identidad (consulta [Campo de identidad](../campo-de-identidad/)) y de los campos compartidos, y es la que referencian otras tablas.
- **Tablas de subclase**: una por cada clase debajo de la raíz, cada una indexada por el identificador de la raíz, con solo los campos propios de esa clase y con todas sus restricciones.
- **Discriminador de tipo** (opcional pero común): una columna en la tabla raíz que nombra la clase concreta.
- **Mapeador**: normalmente un [Mapeador de datos](../mapeador-de-datos/) que escribe las filas en una transacción, monta los joins al leer e instancia la clase correcta.

## Estructura

```mermaid
erDiagram
    payments ||--o| card_payments : "extended by"
    payments ||--o| bank_transfer_payments : "extended by"
    payments ||--o{ refunds : "refunded by"
    payments {
        uuid id PK
        uuid order_id
        int amount_cents
        char currency
        timestamptz created_at
        text kind
    }
    card_payments {
        uuid payment_id PK, FK
        text network
        char last4
        text authorization_code
    }
    bank_transfer_payments {
        uuid payment_id PK, FK
        text iban
        text reference
        timestamptz settled_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        int amount_cents
    }
```

Cada pago tiene exactamente una fila en `payments`. Un pago con tarjeta tiene una fila más en `card_payments` con la misma clave; una transferencia bancaria tiene una fila más en `bank_transfer_payments`. La tabla `refunds` referencia a `payments`, así que un reembolso puede apuntar a cualquier tipo de pago con una clave foránea real. Cada tabla de subclase declara sus propias columnas `NOT NULL` donde el dominio lo indica, y `settled_at` admite nulos solo porque una transferencia no liquidada de verdad no tiene fecha de liquidación.

## Ejemplo

El esquema, en PostgreSQL:

```sql
CREATE TABLE payments (
  id           uuid PRIMARY KEY,
  order_id     uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('card', 'bank_transfer'))
);

CREATE TABLE card_payments (
  payment_id         uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  network            text NOT NULL,
  last4              char(4) NOT NULL,
  authorization_code text NOT NULL
);

CREATE TABLE bank_transfer_payments (
  payment_id uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  iban       text NOT NULL,
  reference  text NOT NULL,
  settled_at timestamptz
);
```

Las clases de dominio no saben nada de tablas:

```typescript
export type PaymentKind = "card" | "bank_transfer";
export type CardNetwork = "visa" | "mastercard" | "amex";

export interface PaymentBase {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
  createdAt: Date;
}

export abstract class Payment {
  abstract readonly kind: PaymentKind;
  constructor(readonly base: PaymentBase) {}
  get id(): string {
    return this.base.id;
  }
}

export class CardPayment extends Payment {
  readonly kind = "card";
  constructor(
    base: PaymentBase,
    readonly network: CardNetwork,
    readonly last4: string,
    readonly authorizationCode: string,
  ) {
    super(base);
  }
}

export class BankTransferPayment extends Payment {
  readonly kind = "bank_transfer";
  constructor(
    base: PaymentBase,
    readonly iban: string,
    readonly reference: string,
    readonly settledAt: Date | null,
  ) {
    super(base);
  }
}
```

El mapeador es dueño de las tablas. Escribe una fila por tabla dentro de una transacción, lee de forma polimórfica con left joins y lee una sola subclase con un inner join que toca solo las tablas que necesita.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface PaymentRow {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  created_at: Date;
  kind: PaymentKind;
  network: CardNetwork | null;
  last4: string | null;
  authorization_code: string | null;
  iban: string | null;
  reference: string | null;
  settled_at: Date | null;
}

const SELECT_ANY_PAYMENT = `
  SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
         c.network, c.last4, c.authorization_code,
         b.iban, b.reference, b.settled_at
  FROM payments p
  LEFT JOIN card_payments c ON c.payment_id = p.id
  LEFT JOIN bank_transfer_payments b ON b.payment_id = p.id`;

export class PaymentMapper {
  constructor(private readonly db: Sql) {}

  async insert(payment: Payment): Promise<void> {
    const b = payment.base;
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO payments (id, order_id, amount_cents, currency, created_at, kind)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [b.id, b.orderId, b.amountCents, b.currency, b.createdAt, payment.kind],
      );
      if (payment instanceof CardPayment) {
        await tx.query(
          `INSERT INTO card_payments (payment_id, network, last4, authorization_code)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.network, payment.last4, payment.authorizationCode],
        );
      } else if (payment instanceof BankTransferPayment) {
        await tx.query(
          `INSERT INTO bank_transfer_payments (payment_id, iban, reference, settled_at)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.iban, payment.reference, payment.settledAt],
        );
      }
    });
  }

  async findById(id: string): Promise<Payment | undefined> {
    const [row] = await this.db.query<PaymentRow>(`${SELECT_ANY_PAYMENT} WHERE p.id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<PaymentRow>(
      `${SELECT_ANY_PAYMENT} WHERE p.order_id = $1 ORDER BY p.created_at`,
      [orderId],
    );
    return rows.map((row) => this.load(row));
  }

  // Superclass-only question: no joins at all.
  async totalPaidCents(orderId: string): Promise<number> {
    const [row] = await this.db.query<{ total: string }>(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE order_id = $1",
      [orderId],
    );
    return Number(row?.total ?? 0);
  }

  // Subclass-only question: inner join, only the tables on this path.
  async findUnsettledTransfers(olderThan: Date): Promise<BankTransferPayment[]> {
    const rows = await this.db.query<PaymentRow>(
      `SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
              NULL AS network, NULL AS last4, NULL AS authorization_code,
              b.iban, b.reference, b.settled_at
       FROM bank_transfer_payments b
       JOIN payments p ON p.id = b.payment_id
       WHERE b.settled_at IS NULL AND p.created_at < $1`,
      [olderThan],
    );
    return rows.map((row) => this.load(row) as BankTransferPayment);
  }

  private load(row: PaymentRow): Payment {
    const base: PaymentBase = {
      id: row.id,
      orderId: row.order_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      createdAt: row.created_at,
    };
    switch (row.kind) {
      case "card":
        if (!row.network || !row.last4 || !row.authorization_code) {
          throw new Error(`Payment ${row.id} is missing its card_payments row`);
        }
        return new CardPayment(base, row.network, row.last4, row.authorization_code);
      case "bank_transfer":
        if (!row.iban || !row.reference) {
          throw new Error(`Payment ${row.id} is missing its bank_transfer_payments row`);
        }
        return new BankTransferPayment(base, row.iban, row.reference, row.settled_at);
      default: {
        const unknownKind: never = row.kind;
        throw new Error(`Unknown payment kind: ${String(unknownKind)}`);
      }
    }
  }
}
```

Usarlo es como usar cualquier otro mapeador; quienes llaman nunca ven los joins:

```typescript
const payments = new PaymentMapper(db);

await payments.insert(
  new CardPayment(
    { id: crypto.randomUUID(), orderId, amountCents: 4_999, currency: "USD", createdAt: new Date() },
    "visa",
    "4242",
    "A1B2C3",
  ),
);

const history = await payments.findByOrder(orderId);
for (const p of history) {
  console.log(p.kind, p.base.amountCents);
}

const stale = await payments.findUnsettledTransfers(new Date(Date.now() - 3 * 86_400_000));
console.log(`${stale.length} transfers have not settled in three days`);
```

Observa las verificaciones defensivas en `load`. Con un código de tipo en la tabla raíz, una fila de subclase faltante es un bug de integridad de datos, y es mejor fallar de forma ruidosa que construir un objeto medio vacío.

## Cuándo usarlo

- Las subclases tienen campos sustancialmente distintos, y una sola tabla ancha tendría sobre todo columnas vacías.
- Quieres que la base de datos haga cumplir las restricciones `NOT NULL`, `CHECK` y de clave foránea sobre los campos específicos de cada subclase.
- Otras tablas necesitan una clave foránea al tipo base (reembolsos a cualquier pago, comentarios a cualquier documento, facturas a cualquier parte).
- Personas y herramientas ajenas a tu aplicación leen el esquema directamente, y una disposición de una tabla por clase es la más fácil de explicar.
- Las consultas apuntan sobre todo a los campos base de todos los tipos o a una subclase específica, y esta disposición sirve bien a ambos casos.
- Es probable que la jerarquía crezca: una subclase nueva es una tabla nueva y una rama nueva en el mapeador, sin alterar las tablas existentes.

## Cuándo no usarlo

- La jerarquía es poco profunda y las subclases agregan uno o dos campos cada una. [Herencia de tabla única](../herencia-de-tabla-única/) es más simple y más rápida, y las columnas vacías son un precio pequeño.
- Las rutas críticas cargan objetos completos de forma polimórfica y la jerarquía es profunda. Cada nivel es otro join, y el abanico de left joins sobre muchas subclases se vuelve lento.
- Casi nunca consultas a lo largo de la jerarquía y nada referencia el tipo base. [Herencia de tabla concreta](../herencia-de-tabla-concreta/) le da a cada clase una tabla autocontenida y evita por completo los joins.
- El rendimiento de escritura es crítico. Cada inserción toca una tabla por nivel, dentro de una transacción, y compite por los índices de la tabla raíz.
- La «jerarquía» es en realidad una variación de comportamiento, no de datos. Modélala con [Estrategia](../estrategia/) o con un código de tipo en una sola tabla en lugar de herencia en el esquema.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Normalizada: cada columna pertenece a una clase y tiene sentido para cada fila | Cargar un objeto completo necesita un join por nivel de la jerarquía |
| Las columnas de las subclases pueden ser `NOT NULL` y llevar restricciones reales | Las cargas polimórficas necesitan outer joins a cada tabla de subclase, o una segunda consulta |
| Otras tablas pueden referenciar la raíz con una clave foránea de verdad | Las inserciones y eliminaciones tocan varias tablas y necesitan una transacción |
| El esquema refleja el modelo de clases, así que es fácil de leer y explicar | La tabla raíz se vuelve un punto caliente de escrituras y bloqueos |
| Agregar una subclase agrega una tabla sin alterar las demás | Subir o bajar un campo en la jerarquía implica migrar datos entre tablas |
| Las consultas sobre los campos base («suma de todos los pagos») no necesitan joins | Las consultas de informes ad hoc deben saber qué tablas unir |

La tensión central está entre la claridad del esquema y el coste de lectura. La herencia de tabla por clase te da el modelo relacional más limpio y más restringido de un árbol de herencia, y lo paga con joins en cada lectura polimórfica. Cuando la jerarquía es poco profunda y la mayoría de las lecturas son «solo campos base» o «una subclase conocida», los joins son baratos y la claridad vale mucho. Cuando la mayoría de las lecturas cargan colecciones mixtas de objetos profundos, los joins dominan y uno de los otros dos patrones de herencia suele encajar mejor. Muchos equipos los mezclan: herencia de tabla por clase en la parte alta de una jerarquía donde importan las referencias, y herencia de tabla única para un grupo de clases hoja pequeñas.

## Notas de implementación

- **Guarda un discriminador en la tabla raíz.** Sondear las tablas de subclase con outer joins funciona, pero una columna `kind` hace explícito el tipo, te permite construir el objeto correcto sin recorrer cada tabla de subclase y ayuda a quienes consultan a mano. Agrega una restricción `CHECK` para que no pueda desviarse.
- **Carga en una consulta o en dos, a propósito.** Una sola consulta con left joins a cada subclase es simple, pero se ensancha con cada subclase. La alternativa es leer primero las filas raíz, agruparlas por `kind` y luego traer las filas de cada subclase con una consulta por tipo. Mide ambas con datos realistas.
- **Usa una transacción para cada escritura.** Un objeto son varias filas; una caída entre inserciones deja una fila raíz huérfana. `ON DELETE CASCADE` de la subclase a la raíz hace atómicas las eliminaciones desde la raíz.
- **Genera la identidad en la aplicación o en la tabla raíz.** Los UUIDs ([identificadores únicos universales](https://en.wikipedia.org/wiki/Universally_unique_identifier)) creados en el código evitan un viaje de ida y vuelta para conocer la clave de la fila raíz antes de insertar la fila de la subclase.
- **Indexa las claves foráneas por las que consultas.** La clave primaria de la subclase ya está indexada; columnas como `order_id` en la raíz necesitan sus propios índices.
- **Cuidado con los cambios de tipo.** Cambiar la clase de un objeto (un pago pendiente que se vuelve pago con tarjeta) implica eliminar una fila de subclase e insertar otra, y actualizar el discriminador, en una sola transacción.
- **Considera vistas para quienes leen.** Una vista de base de datos por clase concreta que haga join de su cadena les da a las personas analistas una tabla plana sin renunciar al almacenamiento normalizado.
- **Prueba el mapeador contra una base de datos real.** Los bugs interesantes son violaciones de restricciones, filas de subclase faltantes y errores en los joins, que un falso en memoria no reproducirá.

## Usos conocidos

- Hibernate y la Jakarta Persistence API admiten este mapeo como `@Inheritance(strategy = InheritanceType.JOINED)`.
- Entity Framework Core lo admite como la estrategia de tabla por tipo (TPT) desde EF Core 5.0, y su documentación discute el coste de rendimiento frente a la tabla por jerarquía.
- Django lo llama herencia multitabla: heredar de un modelo concreto crea una tabla nueva con un vínculo uno a uno a la tabla padre.
- SQLAlchemy lo admite como herencia de tablas unidas, con opciones para cargar las columnas de las subclases de forma anticipada o bajo demanda.

## Patrones relacionados

- [Herencia de tabla única](../herencia-de-tabla-única/): toda la jerarquía en una tabla con una columna de tipo; menos joins, más columnas vacías, restricciones más débiles.
- [Herencia de tabla concreta](../herencia-de-tabla-concreta/): una tabla completa por clase concreta; sin joins para lecturas de una sola clase, pero sin una tabla compartida que referenciar o consultar en conjunto.
- [Mapeador de datos](../mapeador-de-datos/): la capa que normalmente implementa este patrón, manteniendo a las clases de dominio sin saber de la disposición de las tablas.
- [Campo de identidad](../campo-de-identidad/): la clave compartida que une las filas de un objeto entre tablas.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): cómo otros objetos referencian el tipo base a través de la tabla raíz.
- [Mapeo de metadatos](../mapeo-de-metadatos/): cómo los ORMs te permiten declarar esta estrategia con anotaciones o configuración en lugar de escribir los joins a mano.
- [Carga diferida](../carga-diferida/): una forma de posponer la carga de las columnas de las subclases hasta que se necesiten.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, con la comparación con Single Table Inheritance y Concrete Table Inheritance. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Class Table Inheritance», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/classTableInheritance.html>
- Scott W. Ambler, «Mapping Objects to Relational Databases: O/R Mapping In Detail», agiledata.org. Compara las estrategias de mapeo de herencia. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, «Inheritance», documentación de Entity Framework Core. Cubre los mapeos TPH, TPT y TPC y su rendimiento. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, sección «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Documentación de Django, «Models: Multi-table inheritance». <https://docs.djangoproject.com/en/stable/topics/db/models/>
- Documentación de SQLAlchemy, «Mapping Class Inheritance Hierarchies». <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- Wikipedia, «Object-relational impedance mismatch». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
