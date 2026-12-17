---
title: Expandir y contraer
slug: expandir-y-contraer
category: data
kind: pattern
summary: Haz un cambio incompatible de esquema o de interfaz en tres pasos compatibles hacia atrás (añade la forma nueva, migra todo a ella y luego quita la forma antigua) para que ningún despliegue rompa nunca una versión en ejecución.
aliases:
  - Cambio paralelo
  - Expandir/Migrar/Contraer
  - Expand and Contract
  - Parallel Change
  - Expand/Migrate/Contract
tags:
  - schema-evolution
  - zero-downtime
  - continuous-delivery
  - refactoring
related:
  - migraciones-de-base-de-datos-versionadas
  - rama-por-abstracción
  - interruptor-de-funcionalidades
  - despliegue-azul-verde
  - despliegue-gradual
  - lector-tolerante
  - ejecución-en-paralelo
  - aplicación-higuera-estranguladora
---
# Expandir y contraer

## Resumen

Expandir y contraer divide un cambio incompatible en una secuencia de cambios [compatibles hacia atrás](https://en.wikipedia.org/wiki/Backward_compatibility). Primero expandes: añades la columna, el campo o el método nuevo junto al antiguo. Luego migras: mueves a quienes escriben, los datos y a quienes leen, uno a la vez. Por último contraes: borras la forma antigua una vez que nada la usa. En cada punto intermedio, tanto la versión antigua como la nueva de la aplicación pueden ejecutarse contra la misma base de datos, que es lo que hace posibles los despliegues sin tiempo de inactividad.

## También conocido como

Cambio paralelo (Parallel Change), el nombre que le dio Danilo Sato en martinfowler.com. Expandir/Migrar/Contraer (Expand/Migrate/Contract) hace explícita la fase intermedia. En *Refactoring Databases*, Scott Ambler y Pramod Sadalage describen la misma idea como un «periodo de transición» durante el cual coexisten el esquema antiguo y el nuevo.

## Intención

Cambiar una interfaz compartida (un esquema de base de datos, una API, un formato de mensaje, la firma de una función) sin coordinar una actualización simultánea de cada consumidor, manteniendo disponibles lado a lado la forma antigua y la nueva hasta que el último consumidor se haya movido.

## Problema

Tu servicio de pagos guarda los importes en una columna `payments.amount` de tipo `numeric(10,2)`, en dólares. Siguen apareciendo errores de redondeo en los informes, y el equipo decide guardar céntimos enteros en una columna nueva, `amount_cents bigint`, y eliminar la antigua.

El cambio ingenuo es una sola migración: añadir `amount_cents`, copiar los datos, eliminar `amount` y desplegar el código que usa `amount_cents`. En un mundo con un servidor y una ventana de mantenimiento, eso funciona. En tu mundo no:

- Ejecutas doce instancias detrás de un balanceador de carga y despliegas con un [Despliegue gradual](../despliegue-gradual/). Durante varios minutos, las instancias antiguas y las nuevas atienden tráfico juntas. Si la migración se ejecuta primero, las instancias antiguas fallan por la columna `amount` que falta. Si el código sale primero, las instancias nuevas fallan por la `amount_cents` que falta.
- El proceso de conciliación que pertenece al equipo de finanzas lee `amount` directamente. Se despliega con su propio calendario.
- Si el código nuevo tiene un error, quieres revertirlo. Después de `DROP COLUMN`, revertir significa restaurar una copia de seguridad.
- La tabla tiene 80 millones de filas. Copiarlas en una sola sentencia la bloquea el tiempo suficiente para causar una caída.

El cambio es pequeño. El problema es que el esquema y el código no pueden desplegarse en el mismo instante, y cada consumidor del esquema es un despliegue aparte.

## Contexto y fuerzas

- **Los despliegues no son atómicos.** Los despliegues graduales, canario y azul-verde tienen todos una ventana en la que se ejecutan dos versiones a la vez.
- **Los datos compartidos sobreviven al código.** Cualquier versión del código puede encontrarse con cualquier versión del esquema que esté a un paso de distancia.
- **Revertir debe seguir siendo barato.** Un paso destructivo quita tu salida de emergencia.
- **Los consumidores son independientes.** Otros servicios, informes y procesos por lotes leen la misma tabla y avanzan a su propio ritmo.
- **Los datos grandes no pueden moverse de una vez.** Los rellenos de datos deben hacerse por lotes para evitar bloqueos largos y rezago de replicación.
- **La complejidad temporal tiene un coste.** Las escrituras dobles y el código de compatibilidad son deuda que debe pagarse, o la «transición» pasa a ser permanente.

## Solución

Divide el cambio en fases. Cada fase es un despliegue aparte, y cada una es compatible con la fase anterior y con la siguiente.

1. **Expandir.** Añade la forma nueva sin quitar nada. Añade `amount_cents` como una columna que admite nulos. El código antiguo la ignora.
2. **Escritura doble.** Despliega código que escribe tanto `amount` como `amount_cents` en cada inserción y actualización, y que todavía lee `amount`.
3. **Relleno de datos.** Copia los datos históricos a la forma nueva en lotes pequeños hasta que cada fila tenga `amount_cents`. Luego, si corresponde, añade la restricción `NOT NULL`.
4. **Cambiar las lecturas.** Despliega código que lee `amount_cents`. Sigue escribiendo ambas, para que revertir al paso 2 sea seguro. Mueve también en esta fase a los otros consumidores, como el proceso de conciliación.
5. **Dejar de escribir la forma antigua.** Despliega código que escribe solo `amount_cents`. Primero haz que `amount` admita nulos si no lo hacía.
6. **Contraer.** Una vez que ningún código desplegado y ningún consumidor externo toque `amount`, elimínala.

Los participantes son:

- **Forma antigua y forma nueva**: las dos formas coexistentes de la interfaz.
- **Scripts de migración**: normalmente aplicados mediante [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/), uno por fase de esquema.
- **Capa de compatibilidad**: el código de aplicación que escribe ambas y lee una, a menudo controlado por un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/).
- **Proceso de relleno**: mueve los datos históricos por lotes.
- **Consumidores**: todo lo demás que lee o escribe la interfaz y debe moverse antes de la fase de contracción.

Las migraciones versionadas son el mecanismo que aplica cada paso del esquema en orden; expandir y contraer es el plan que decide qué pasos aplicar y cuándo. Casi siempre usarás ambos.

## Estructura

```mermaid
sequenceDiagram
    participant DB as Database
    participant App as Application
    participant Job as Backfill job
    Note over DB: Expand
    DB->>DB: ADD COLUMN amount_cents (nullable)
    Note over App: Dual write, read old
    App->>DB: write amount and amount_cents
    Job->>DB: fill amount_cents in batches
    Note over App: Read new, still dual write
    App->>DB: read amount_cents
    Note over App: Write new only
    App->>DB: write amount_cents
    Note over DB: Contract
    DB->>DB: DROP COLUMN amount
```

Cada flecha de este diagrama es un despliegue o una ejecución de proceso aparte. Entre cualesquiera dos de ellos, la versión anterior y la versión siguiente funcionan ambas contra el esquema actual, así que un despliegue gradual o una reversión nunca se encuentran con una columna que no esperan.

## Ejemplo

El repositorio de abajo está controlado por un ajuste de fase que el equipo avanza un despliegue a la vez. En un sistema real la fase vive en la configuración o en un servicio de banderas de funcionalidades para que pueda cambiarse, y revertirse, sin un cambio de código.

```typescript
import pg from "pg";

export type AmountMigrationPhase =
  | "dual-write-read-old"
  | "dual-write-read-new"
  | "write-new-read-new";

export interface Payment {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

type PaymentRow = {
  id: string;
  order_id: string;
  amount: string | null;        // numeric arrives as a string from pg
  amount_cents: string | null;  // bigint arrives as a string from pg
  currency: string;
};

const dollarsToCents = (dollars: string): number => {
  const [whole, fraction = ""] = dollars.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return sign * (Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2)));
};
const centsToDollars = (cents: number): string => (cents / 100).toFixed(2);

export class PaymentRepository {
  constructor(private readonly pool: pg.Pool, private readonly phase: () => AmountMigrationPhase) {}

  async insert(p: Payment): Promise<void> {
    if (this.phase() === "write-new-read-new") {
      await this.pool.query(
        "INSERT INTO payments (id, order_id, amount_cents, currency) VALUES ($1, $2, $3, $4)",
        [p.id, p.orderId, p.amountCents, p.currency],
      );
      return;
    }
    await this.pool.query(
      "INSERT INTO payments (id, order_id, amount, amount_cents, currency) VALUES ($1, $2, $3, $4, $5)",
      [p.id, p.orderId, centsToDollars(p.amountCents), p.amountCents, p.currency],
    );
  }

  async findById(id: string): Promise<Payment | undefined> {
    const { rows } = await this.pool.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
    const row = rows[0];
    if (!row) return undefined;
    return { id: row.id, orderId: row.order_id, amountCents: this.readAmount(row), currency: row.currency };
  }

  private readAmount(row: PaymentRow): number {
    if (this.phase() === "dual-write-read-old") {
      if (row.amount === null) throw new Error(`Payment ${row.id} has no legacy amount`);
      return dollarsToCents(row.amount);
    }
    if (row.amount_cents === null) throw new Error(`Payment ${row.id} not backfilled`);
    return Number(row.amount_cents);
  }
}

// Backfill in small batches using keyset pagination, so no long locks.
export async function backfillAmountCents(pool: pg.Pool, batchSize = 5_000): Promise<number> {
  let lastId = "";
  let total = 0;
  for (;;) {
    const { rows, rowCount } = await pool.query<{ id: string }>(
      `UPDATE payments p
          SET amount_cents = round(p.amount * 100)::bigint
         FROM (SELECT id FROM payments
                WHERE id > $1 AND amount_cents IS NULL AND amount IS NOT NULL
                ORDER BY id LIMIT $2) batch
        WHERE p.id = batch.id
        RETURNING p.id`,
      [lastId, batchSize],
    );
    if (!rowCount) return total;
    total += rowCount;
    lastId = rows.reduce((max, r) => (r.id > max ? r.id : max), lastId);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let replicas keep up
  }
}
```

Los pasos del esquema son archivos de migración ordinarios aplicados en orden, mostrados aquí como el SQL que contienen:

```typescript
export const amountCentsMigrations = [
  { version: 41, name: "expand_add_amount_cents",
    sql: "ALTER TABLE payments ADD COLUMN amount_cents bigint" },
  { version: 42, name: "enforce_amount_cents",
    sql: "ALTER TABLE payments ALTER COLUMN amount_cents SET NOT NULL" },
  { version: 43, name: "relax_legacy_amount",
    sql: "ALTER TABLE payments ALTER COLUMN amount DROP NOT NULL" },
  { version: 44, name: "contract_drop_amount",
    sql: "ALTER TABLE payments DROP COLUMN amount" },
] as const;

// Usage across deploys:
// Deploy A: migration 41, code with phase "dual-write-read-old".
// Job:      await backfillAmountCents(pool); then migration 42.
// Deploy B: phase "dual-write-read-new"; move the reconciliation job to amount_cents.
// Deploy C: migration 43, phase "write-new-read-new".
// Deploy D: after a full release cycle with no reads of amount, migration 44.
```

Fíjate en el orden de las migraciones 42 y 43 en relación con las fases. `NOT NULL` en la columna nueva solo es seguro después de que cada escritor la llena y el relleno de datos termina. Quitar `NOT NULL` de la columna antigua debe ocurrir antes de que cualquier código deje de escribirla. Acertar en esos dos órdenes es la mayor parte del oficio. En PostgreSQL, añadir `NOT NULL` a una tabla grande la recorre completa; añadir una restricción `CHECK (amount_cents IS NOT NULL) NOT VALID` y validarla por separado evita un bloqueo exclusivo largo.

## Cuándo usarlo

- Cualquier cambio incompatible a un esquema que pueda tocar más de una versión del código en ejecución: renombres, cambios de tipo, dividir o fusionar columnas o tablas, mover datos a una tabla nueva.
- Despliegas con despliegues graduales, canario o [Despliegue azul-verde](../despliegue-azul-verde/) y quieres cero tiempo de inactividad.
- Otros equipos o servicios consumen la misma tabla, API o evento, y no puedes actualizarlos en sincronía.
- Revertir debe seguir siendo posible durante al menos una versión después del cambio.
- Dentro de una base de código, para cambiar la firma de una función o de una interfaz muy usada sin un commit gigante.

## Cuándo no usarlo

- El cambio es puramente aditivo: una columna nueva que admite nulos o un campo opcional nuevo ya es compatible hacia atrás y no necesita fase de contracción.
- Eres dueño del único consumidor y puedes permitirte una ventana de mantenimiento corta; una sola migración es más simple y termina el mismo día.
- Los datos son desechables (una tabla de caché, un esquema de staging) y pueden reconstruirse.
- Prototipos muy tempranos, donde el esquema cambia a diario y todavía no existen datos de producción.
- Necesitas reemplazar todo un componente en lugar de una interfaz; recurre a la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) o a la [Rama por abstracción](../rama-por-abstracción/), que aplican el mismo espíritu a mayor escala.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin tiempo de inactividad y sin despliegues en sincronía | Un cambio se convierte en entre cuatro y seis despliegues repartidos en días o semanas |
| Cada paso puede revertirse | Las escrituras dobles y el código de compatibilidad añaden complejidad temporal |
| Los consumidores migran a su propio ritmo | La fase de contracción es fácil de olvidar, dejando columnas muertas para siempre |
| Los rellenos de datos grandes se ejecutan en segundo plano, por lotes | Los datos antiguos y los nuevos pueden desviarse si algún escritor se salta la escritura doble |
| Funciona igual para esquemas, API, eventos y firmas de código | Requiere disciplina y seguimiento entre equipos |

La tensión central está entre la seguridad y la velocidad. Expandir y contraer convierte un paso riesgoso en varios seguros, lo que cuesta tiempo de calendario y atención. El modo de fallo no es un despliegue roto; es la migración que se estanca después de la fase de expansión y deja ambas formas en su lugar durante años. Trata el paso de contracción como parte del trabajo, dale un ticket y una persona responsable cuando empieces, y verifica con los registros de consultas o con auditoría a nivel de columna que nada siga leyendo la forma antigua antes de eliminarla.

## Notas de implementación

- **Los triggers de base de datos pueden hacer la escritura doble.** Un trigger que copia `amount` en `amount_cents` mantiene consistentes los caminos de código antiguos sin un cambio de código. Esconde comportamiento en la base de datos, así que documéntalo y quítalo en la fase de contracción.
- **Verifica antes de cambiar las lecturas.** Ejecuta una consulta de comparación (filas donde las dos columnas no coinciden) y alerta ante cualquier resultado. Para las transformaciones riesgosas, lee ambas y compara en producción, al estilo de la [Ejecución en paralelo](../ejecución-en-paralelo/).
- **Los renombres son el caso clásico.** Renombrar una columna o una tabla siempre es un cambio de expandir y contraer. Algunos equipos añaden una vista con el nombre antiguo como parte de la fase de expansión.
- **Las API funcionan igual.** Añade el campo nuevo, haz que los clientes se muevan a él mientras los servidores devuelven ambos, y luego quita el campo antiguo. Un [Lector tolerante](../lector-tolerante/) hace que la fase de expansión sea invisible para los clientes.
- **Mantén cada migración pequeña y en línea.** Usa las opciones de tu base de datos para crear índices en línea y validar restricciones; un solo `ALTER` bloqueante deshace el beneficio.
- **Rastrea las fases en un solo lugar.** Una lista de verificación corta en el pull request o en el ticket (expandir, escritura doble, relleno, cambiar lecturas, dejar de escribir lo antiguo, contraer) mantiene visible la secuencia a lo largo de semanas.

## Usos conocidos

- El artículo «ParallelChange» de Danilo Sato en martinfowler.com describe el patrón para código e interfaces.
- *Refactoring Databases* cataloga docenas de refactorizaciones de bases de datos (Rename Column, Split Table, Replace Type Code) con un periodo de transición explícito en el que coexisten el esquema antiguo y el nuevo.
- Las herramientas de migración de esquemas en línea como gh-ost de GitHub y pt-online-schema-change de Percona automatizan para MySQL una forma relacionada, con tabla sombra, de la secuencia de expandir, copiar y hacer el corte.
- Herramientas de PostgreSQL como pgroll están construidas alrededor de ejecutar migraciones de expandir y contraer sirviendo lado a lado las versiones antigua y nueva del esquema.

## Patrones relacionados

- [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/): el mecanismo que aplica en orden el cambio de esquema de cada fase; expandir y contraer decide las fases.
- [Rama por abstracción](../rama-por-abstracción/): la misma idea incremental aplicada a reemplazar una implementación detrás de una interfaz.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): cambia las fases de lectura y escritura en tiempo de ejecución y te permite revertir sin un despliegue.
- [Despliegue gradual](../despliegue-gradual/): el estilo de despliegue que hace obligatoria la compatibilidad entre versiones mezcladas.
- [Despliegue azul-verde](../despliegue-azul-verde/): necesita la misma compatibilidad, porque ambos entornos comparten la base de datos.
- [Lector tolerante](../lector-tolerante/): permite que los consumidores de API y de mensajes sobrevivan intactos a la fase de expansión.
- [Ejecución en paralelo](../ejecución-en-paralelo/): ejecuta juntos los caminos antiguo y nuevo y compara los resultados para ganar confianza antes del cambio.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): reemplazo incremental a la escala de todo un sistema.

## Referencias y lecturas adicionales

- Danilo Sato, «ParallelChange», martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler y Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006.
- Pramod Sadalage y Martin Fowler, «Evolutionary Database Design», martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 12, «Managing Data».
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler, «BranchByAbstraction», martinfowler.com. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Documentación de PostgreSQL, «ALTER TABLE». <https://www.postgresql.org/docs/current/sql-altertable.html>
- Wikipedia, «Schema migration». <https://en.wikipedia.org/wiki/Schema_migration>
