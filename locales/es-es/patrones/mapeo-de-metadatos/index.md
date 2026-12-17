---
title: Mapeo de metadatos
slug: mapeo-de-metadatos
category: enterprise-application
kind: pattern
summary: Describe como datos la correspondencia entre los campos de los objetos y las columnas de la base de datos, y deja que un solo mapeador genérico lea esa descripción en lugar de escribir a mano código de mapeo para cada clase.
aliases:
  - Metadatos de mapeo
  - Mapeo declarativo
  - Metadata Mapping
  - Mapping Metadata
  - Declarative Mapping
tags:
  - object-relational-mapping
  - persistence
  - metaprogramming
  - configuration
related:
  - mapeador-de-datos
  - objeto-de-consulta
  - repositorio
  - campo-de-identidad
  - convención-sobre-configuración
  - herencia-de-tabla-por-clase
  - intérprete
---
# Mapeo de metadatos

## Resumen

El mapeo de metadatos guarda los detalles de un mapeo objeto-relacional, como en qué tabla vive una clase y a qué columna corresponde cada campo, en una descripción declarativa en lugar de en código escrito a mano. Un solo mapeador genérico lee esa descripción para construir el SQL y convertir filas en objetos y viceversa. La descripción puede venir de archivos de configuración, de anotaciones o decoradores en el código, o de una estructura de datos simple, y puede interpretarse en tiempo de ejecución o usarse para generar código por adelantado.

## También conocido como

Metadatos de mapeo (mapping metadata), mapeo declarativo (declarative mapping). En la práctica aparece con los nombres de los mecanismos que lo transportan: archivos de mapeo de Hibernate, anotaciones de Jakarta Persistence, la configuración fluida del modelo de Entity Framework Core y los decoradores en los ORMs de TypeScript.

## Intención

Eliminar el código repetitivo y propenso a errores que copia cada campo entre un objeto y una fila, expresando la correspondencia una sola vez como datos e implementando una sola vez, de forma genérica, la copia, la construcción de consultas y la conversión de tipos.

## Problema

Estás construyendo un sistema de citas para una clínica con una capa de [Mapeador de datos](../mapeador-de-datos/) escrita a mano. El `AppointmentMapper` tiene un `SELECT` que lista once columnas, un `INSERT` que lista las mismas once, un `UPDATE` que lista diez de ellas y un método `load` que copia once campos de la fila, convirtiendo `starts_at` de cadena a `Date` y `status` de un código de texto a un tipo unión. `PatientMapper`, `ClinicianMapper`, `RoomMapper` e `InvoiceMapper` tienen la misma forma con otros nombres.

Luego alguien agrega `telehealth_url` a las citas. Lo agrega al `SELECT` y a `load`, olvida el `UPDATE`, y durante dos semanas cada cita reprogramada pierde en silencio su enlace de vídeo. Para detectarlo, una revisión de código habría tenido que comparar a ojo cinco listas de nombres de columnas.

Este código no es difícil, solo es tedioso, y el tedio produce justo este tipo de bug. Cada mapeador repite el mismo algoritmo. Solo difieren los nombres y las conversiones, y esos son datos, no lógica.

## Contexto y fuerzas

- **El código de mapeo es muy repetitivo.** El mismo algoritmo (listar columnas, enlazar parámetros, convertir tipos, construir objetos) aparece una vez por clase.
- **La repetición causa desviaciones.** Las listas de columnas en `SELECT`, `INSERT`, `UPDATE` y `load` deben coincidir, y nada las obliga a hacerlo.
- **El mapeo es información que otras herramientas quieren.** Las migraciones, la validación de esquemas, los constructores de consultas y las pantallas de administración necesitan conocer los mismos nombres de tablas y columnas.
- **El código genérico es más difícil de leer y depurar.** Una traza de pila que pasa por un motor reflexivo dice menos que una que pasa por `AppointmentMapper.load`.
- **No todos los mapeos son regulares.** Algunos campos necesitan conversiones personalizadas, columnas calculadas o joins que una descripción simple no puede expresar.
- **El rendimiento importa en las rutas críticas.** Interpretar metadatos en cada fila cuesta algo en comparación con código en línea recta.

## Solución

Describe el mapeo como datos. Para cada clase, registra el nombre de la tabla, qué campo es la identidad y, para cada campo, su nombre de columna y cualquier conversión entre la representación de la base de datos y la del dominio. Luego escribe un solo mapeador genérico que, dados los metadatos de una clase, pueda construir las listas de columnas, generar las sentencias `SELECT`, `INSERT` y `UPDATE`, traducir nombres de campos a nombres de columnas en las consultas y cargar filas en objetos.

Hay dos formas de usar los metadatos:

- **Mapeo reflexivo (interpretado)**: el mapeador genérico lee los metadatos en tiempo de ejecución y usa [reflexión](https://en.wikipedia.org/wiki/Reflective_programming) o acceso dinámico a propiedades para mover los valores. Es flexible y no necesita paso de compilación.
- **Generación de código**: una herramienta lee los metadatos y emite clases mapeadoras ordinarias como código fuente, que compilas y ejecutas como código escrito a mano. Es rápido y fácil de recorrer paso a paso, a costa de un paso de compilación y de archivos generados que administrar.

Los participantes son:

- **Metadatos de mapeo**: la descripción de tablas, columnas, identidad y conversiones. Puede vivir en un archivo aparte, en anotaciones o decoradores sobre las clases de dominio, o en una estructura de datos tipada.
- **Mapeador genérico**: el código que interpreta los metadatos para realizar las operaciones de base de datos de cualquier clase mapeada.
- **Convertidores de tipos**: objetos pequeños que traducen entre valores de columna y valores de dominio (fechas, enums, dinero, JSON).
- **Clases de dominio**: idealmente sin saber de la base de datos, aparte de las anotaciones que decidas ponerles.

## Estructura

```mermaid
classDiagram
    class EntityMap~T~ {
        +table: string
        +key: keyof T
        +fields: FieldMap~T~
    }
    class FieldSpec~V~ {
        +column: string
        +converter?: Converter~V~
    }
    class Converter~V~ {
        +toDb(value: V) unknown
        +fromDb(raw: unknown) V
    }
    class MetadataMapper~T~ {
        +findById(id) T
        +findWhere(criteria) T[]
        +insert(entity: T)
        +update(entity: T)
    }
    class Sql {
        +query(text, params) Row[]
    }
    EntityMap *-- FieldSpec : one per field
    FieldSpec --> Converter
    MetadataMapper --> EntityMap : reads
    MetadataMapper --> Sql : runs generated SQL
```

Cada tipo de dominio tiene un `EntityMap` que nombra la tabla, la clave y un `FieldSpec` por cada campo. El `MetadataMapper` se escribe una sola vez. Cuando se le pide cargar, construye la lista de columnas a partir de los metadatos, ejecuta la consulta y recorre las especificaciones de campos para copiar y convertir cada valor a un objeto nuevo. Cuando se le pide guardar, recorre las mismas especificaciones en la dirección contraria. Como `SELECT`, `INSERT` y `UPDATE` salen todos de una sola lista, no pueden desincronizarse.

## Ejemplo

Empieza con los tipos de dominio y unos cuantos convertidores reutilizables:

```typescript
export type AppointmentStatus = "booked" | "checked_in" | "completed" | "cancelled";

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  clinicianId: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  telehealthUrl: string | null;
}

export interface Patient {
  id: string;
  fullName: string;
  dateOfBirth: Date;
  email: string | null;
  allergies: string[];
}

export interface Converter<V> {
  toDb(value: V): unknown;
  fromDb(raw: unknown): V;
}

export const timestamp: Converter<Date> = {
  toDb: (d) => d.toISOString(),
  fromDb: (raw) => (raw instanceof Date ? raw : new Date(String(raw))),
};

export const jsonArray: Converter<string[]> = {
  toDb: (values) => JSON.stringify(values),
  fromDb: (raw) => (typeof raw === "string" ? (JSON.parse(raw) as string[]) : (raw as string[])),
};

export function oneOf<V extends string>(allowed: readonly V[]): Converter<V> {
  return {
    toDb: (v) => v,
    fromDb: (raw) => {
      if (typeof raw === "string" && (allowed as readonly string[]).includes(raw)) return raw as V;
      throw new Error(`Unexpected value ${String(raw)}; expected one of ${allowed.join(", ")}`);
    },
  };
}
```

Los metadatos son datos simples y tipados. El tipo mapeado `FieldMap<T>` exige una entrada por cada propiedad de `T`, así que agregar `telehealthUrl` a `Appointment` sin mapearlo es un error de compilación en lugar de una pérdida silenciosa de datos.

```typescript
export interface FieldSpec<V> {
  column: string;
  converter?: Converter<V>;
}

export type FieldMap<T> = { [K in keyof T]-?: FieldSpec<T[K]> };

export interface EntityMap<T> {
  table: string;
  key: keyof T & string;
  fields: FieldMap<T>;
}

export const appointmentMap: EntityMap<Appointment> = {
  table: "appointments",
  key: "id",
  fields: {
    id: { column: "id" },
    clinicId: { column: "clinic_id" },
    patientId: { column: "patient_id" },
    clinicianId: { column: "clinician_id" },
    startsAt: { column: "starts_at", converter: timestamp },
    durationMinutes: { column: "duration_minutes" },
    status: { column: "status", converter: oneOf(["booked", "checked_in", "completed", "cancelled"]) },
    telehealthUrl: { column: "telehealth_url" },
  },
};

export const patientMap: EntityMap<Patient> = {
  table: "patients",
  key: "id",
  fields: {
    id: { column: "id" },
    fullName: { column: "full_name" },
    dateOfBirth: { column: "date_of_birth", converter: timestamp },
    email: { column: "email" },
    allergies: { column: "allergies_json", converter: jsonArray },
  },
};
```

Un solo mapeador genérico atiende a todas las entidades. Interpreta los metadatos en tiempo de ejecución:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

type Row = Record<string, unknown>;
type Entry = [property: string, spec: FieldSpec<unknown>];

export class MetadataMapper<T> {
  private readonly entries: Entry[];
  private readonly selectList: string;

  constructor(private readonly db: Sql, private readonly map: EntityMap<T>) {
    this.entries = Object.entries(map.fields) as Entry[];
    this.selectList = this.entries.map(([, spec]) => spec.column).join(", ");
  }

  async findById(id: T[keyof T & string]): Promise<T | undefined> {
    const keyColumn = this.columnFor(this.map.key);
    const [row] = await this.db.query<Row>(
      `SELECT ${this.selectList} FROM ${this.map.table} WHERE ${keyColumn} = $1`,
      [id],
    );
    return row ? this.load(row) : undefined;
  }

  async findWhere(criteria: Partial<T>): Promise<T[]> {
    const params: unknown[] = [];
    const conditions = Object.entries(criteria).map(([property, value]) => {
      const spec = this.specFor(property);
      params.push(spec.converter ? spec.converter.toDb(value) : value);
      return `${spec.column} = $${params.length}`;
    });
    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const rows = await this.db.query<Row>(`SELECT ${this.selectList} FROM ${this.map.table}${where}`, params);
    return rows.map((row) => this.load(row));
  }

  async insert(entity: T): Promise<void> {
    const columns = this.entries.map(([, spec]) => spec.column);
    const placeholders = columns.map((_, i) => `$${i + 1}`);
    await this.db.query(
      `INSERT INTO ${this.map.table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
      this.valuesOf(entity, this.entries),
    );
  }

  async update(entity: T): Promise<void> {
    const nonKey = this.entries.filter(([property]) => property !== this.map.key);
    const assignments = nonKey.map(([, spec], i) => `${spec.column} = $${i + 1}`);
    const keyColumn = this.columnFor(this.map.key);
    await this.db.query(
      `UPDATE ${this.map.table} SET ${assignments.join(", ")} WHERE ${keyColumn} = $${nonKey.length + 1}`,
      [...this.valuesOf(entity, nonKey), entity[this.map.key]],
    );
  }

  columnFor(property: string): string {
    return this.specFor(property).column;
  }

  private specFor(property: string): FieldSpec<unknown> {
    const entry = this.entries.find(([p]) => p === property);
    if (!entry) throw new Error(`${this.map.table}: no mapping for property "${property}"`);
    return entry[1];
  }

  private valuesOf(entity: T, entries: Entry[]): unknown[] {
    const source = entity as Record<string, unknown>;
    return entries.map(([property, spec]) =>
      spec.converter ? spec.converter.toDb(source[property]) : source[property],
    );
  }

  private load(row: Row): T {
    const entity: Record<string, unknown> = {};
    for (const [property, spec] of this.entries) {
      const raw = row[spec.column];
      entity[property] = spec.converter && raw !== null ? spec.converter.fromDb(raw) : raw;
    }
    return entity as T;
  }
}
```

El uso es el mismo para todos los tipos mapeados, y agregar una sexta entidad significa escribir metadatos, no un mapeador:

```typescript
const appointments = new MetadataMapper(db, appointmentMap);
const patients = new MetadataMapper(db, patientMap);

const todaysBookings = await appointments.findWhere({ clinicId: "c-17", status: "booked" });

for (const appt of todaysBookings) {
  const patient = await patients.findById(appt.patientId);
  console.log(appt.startsAt.toISOString(), patient?.fullName, patient?.allergies.join(", "));
}

const first = todaysBookings[0];
if (first) {
  await appointments.update({ ...first, status: "checked_in" });
}
```

Los nombres de tablas y columnas vienen solo de los metadatos, nunca de quienes llaman, así que es seguro ponerlos en el texto SQL; los valores siempre viajan como parámetros enlazados. El convertidor se omite para `NULL` para que las columnas que admiten nulos, como `email`, hagan el viaje de ida y vuelta como `null`.

## Cuándo usarlo

- Tienes muchas clases con mapeos regulares, campo por campo, y los mapeadores escritos a mano son casi el mismo código con otros nombres.
- Las listas de columnas se siguen desincronizando entre `SELECT`, `INSERT`, `UPDATE` y el código de carga, causando bugs de pérdida de datos.
- Otras herramientas necesitan los mismos datos de mapeo: migraciones, verificaciones de diferencias de esquema, constructores de consultas que aceptan nombres de campos del dominio, bitácoras de auditoría o pantallas de administración.
- Estás construyendo o extendiendo un framework de persistencia, donde los metadatos son la única forma sensata de admitir clases que todavía no has visto.
- Quieres que el mapeo pueda revisarse como una declaración compacta junto al tipo de dominio, en lugar de estar repartido en varios métodos.

## Cuándo no usarlo

- Tienes un puñado de entidades. Tres mapeadores explícitos son más fáciles de leer y depurar que un motor genérico más metadatos.
- La mayoría de los mapeos son irregulares: valores calculados, escrituras en varias tablas, procedimientos almacenados o esquemas heredados con codificaciones raras. Los metadatos acumulan salidas de emergencia hasta volverse código escrito en un lenguaje peor.
- Ya usas un ORM. Su sistema de metadatos es este patrón; escribe anotaciones o configuración del modelo en lugar de construir el tuyo.
- Tu equipo prefiere SQL explícito por rendimiento y visibilidad en cada consulta. Un constructor de consultas o SQL simple con resultados tipados puede convenirte más que una capa de mapeo.
- El modelo de dominio es simple y la base de datos es el modelo. [Registro activo](../registro-activo/) con [Convención sobre configuración](../convención-sobre-configuración/) puede inferir la mayor parte del mapeo a partir de los nombres y casi no necesita metadatos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina el código de mapeo repetitivo; un motor atiende a todas las clases | El motor genérico es más difícil de leer, depurar y recorrer paso a paso que el código simple |
| Las listas de columnas se derivan de una sola fuente, así que no pueden desincronizarse | Los mapeos irregulares necesitan salidas de emergencia que complican los metadatos |
| Los metadatos pueden alimentar otras herramientas: migraciones, validación, traducción de consultas | Los errores en los metadatos aparecen en tiempo de ejecución (a menos que estén tipados o generados) |
| Agregar una entidad es una declaración, no una clase | La interpretación reflexiva agrega una sobrecarga por fila en las rutas críticas |
| El código de consultas puede usar nombres de campos del dominio y traducirlos a columnas | Las anotaciones en las clases de dominio acoplan el dominio al framework de persistencia |
| Los mapeos son compactos y fáciles de revisar | El motor en sí es un framework que ahora mantienes tú |

La tensión central está entre el código explícito y la maquinaria genérica. Los mapeadores escritos a mano son evidentes: puedes leer exactamente qué SQL se ejecuta y por qué. El mapeo de metadatos cambia esa evidencia por consistencia y apalancamiento, ya que cada clase se mapea de la misma forma con el mismo motor probado. El intercambio vale la pena cuando la cantidad de clases mapeadas es grande y sus mapeos son regulares, por eso todo ORM serio está construido sobre él. No vale la pena para unas cuantas clases, ni para mapeos tan irregulares que los metadatos necesiten su propio lenguaje de scripts. Los metadatos tipados, como en el ejemplo, recuperan parte de la seguridad que pierden los archivos de configuración simples.

## Notas de implementación

- **Elige dónde viven los metadatos.** Los archivos aparte (XML, YAML, JSON) mantienen limpias las clases de dominio, pero se desincronizan del código. Las anotaciones o los decoradores están junto a los campos y son fáciles de mantener al día, a costa de meter preocupaciones de persistencia en el dominio. Una estructura de datos tipada, como la de arriba, mantiene limpio el dominio y deja que el compilador verifique la cobertura.
- **Prefiere metadatos tipados en TypeScript.** Los tipos mapeados como `{ [K in keyof T]-?: FieldSpec<T[K]> }` convierten un campo faltante o mal escrito en un error de compilación y atan el tipo de cada convertidor a su campo.
- **Valida al arrancar.** Compara los metadatos con el esquema real (por ejemplo, mediante el information schema de la base de datos) cuando arranca la aplicación o en una prueba, para que una columna renombrada falle de inmediato y no en la primera solicitud.
- **Decide entre interpretar y generar.** Interpretar es más simple de construir y cambiar. Generar código (como hacen algunos ORMs y constructores de consultas de TypeScript a partir de un archivo de esquema) da código legible, rápido y con tipos estáticos, pero debes regenerarlo después de cada cambio.
- **Guarda en caché los artefactos derivados.** Construye las listas de columnas y las cadenas SQL una vez por entidad, como hace el constructor de arriba, no una vez por llamada.
- **Conserva una salida de emergencia.** Permite un convertidor personalizado, una sobrescritura con SQL directo o un mapeador escrito a mano para las pocas clases que no encajan. No hagas crecer el lenguaje de metadatos para cubrirlo todo.
- **Mapea la herencia de forma explícita.** Los metadatos son donde declaras [Herencia de tabla por clase](../herencia-de-tabla-por-clase/), [Herencia de tabla única](../herencia-de-tabla-única/) o [Herencia de tabla concreta](../herencia-de-tabla-concreta/) para una jerarquía, junto con la columna discriminadora.
- **Reutiliza los metadatos para las consultas.** Un [Objeto de consulta](../objeto-de-consulta/) puede aceptar nombres de campos del dominio y usar los metadatos para traducirlos a columnas, para que quienes llaman nunca escriban nombres de columnas.

## Usos conocidos

- Hibernate mapea clases usando anotaciones de Jakarta Persistence o archivos de mapeo XML, interpretados en tiempo de ejecución.
- Entity Framework Core construye su modelo a partir de convenciones, atributos de anotación de datos y configuración fluida en `OnModelCreating`.
- El mapeo declarativo de SQLAlchemy describe tablas y columnas como atributos de clase, que el ORM lee para construir la configuración de su mapeador.
- TypeORM y MikroORM describen las entidades con decoradores de TypeScript que registran los metadatos de las columnas para que el ORM los lea.
- Prisma toma la ruta de la generación de código: un archivo de esquema describe los modelos, y un generador emite un cliente tipado.

## Patrones relacionados

- [Mapeador de datos](../mapeador-de-datos/): el mapeo de metadatos es la forma habitual de implementar un mapeador de datos de forma genérica, en lugar de una clase escrita a mano por entidad.
- [Objeto de consulta](../objeto-de-consulta/): usa los metadatos para traducir nombres de campos del dominio a nombres de columnas al construir el SQL.
- [Repositorio](../repositorio/): se ubica encima de un mapeador guiado por metadatos y le da al dominio una interfaz parecida a una colección.
- [Campo de identidad](../campo-de-identidad/): los metadatos registran qué campo es la identidad y cómo se genera.
- [Convención sobre configuración](../convención-sobre-configuración/): infiere la mayor parte de los metadatos de mapeo a partir de los nombres, así que solo declaras las excepciones.
- [Herencia de tabla por clase](../herencia-de-tabla-por-clase/): una de las estrategias de herencia que los metadatos suelen seleccionar.
- [Intérprete](../intérprete/): un mapeador de metadatos reflexivo es un intérprete de un pequeño lenguaje de mapeo.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, que discute los programas reflexivos frente a la generación de código. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Metadata Mapping», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/metadataMapping.html>
- Microsoft, «Creating and Configuring a Model», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/>
- Jakarta EE, especificación «Jakarta Persistence». Define las anotaciones de mapeo estándar y los descriptores XML. <https://jakarta.ee/specifications/persistence/>
- Hibernate ORM User Guide. <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Documentación de SQLAlchemy, «Table Configuration with Declarative». <https://docs.sqlalchemy.org/en/20/orm/declarative_tables.html>
- TypeScript Handbook, «Decorators». <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Documentación de Prisma, «Prisma schema overview». <https://www.prisma.io/docs/orm/prisma-schema/overview>
- Wikipedia, «Object-relational mapping». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
