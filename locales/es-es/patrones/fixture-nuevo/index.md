---
title: Fixture nuevo
slug: fixture-nuevo
category: testing
kind: pattern
summary: Dale a cada prueba su propio fixture recién construido, usado una vez y desechado, para que ninguna prueba pueda ver ni alterar el estado que dejó otra prueba.
aliases:
  - Contexto nuevo
  - Fixture privado
  - Fresh Fixture
  - Fresh Context
  - Private Fixture
tags:
  - test-fixtures
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - fixture-compartido
  - prueba-en-cuatro-fases
  - preparar-actuar-afirmar
  - madre-de-objetos
  - constructor-de-datos-de-prueba
  - objeto-falso
  - prueba-hermética
  - prueba-intermitente
---
# Fixture nuevo

## Resumen

Con un fixture nuevo, cada prueba construye desde cero los objetos, los datos y el entorno que necesita, se ejecuta y los desecha. Nada sobrevive de una prueba a la siguiente, así que las pruebas pueden ejecutarse en cualquier orden, solas o en paralelo, y comportarse igual. Es la estrategia de fixture predeterminada por una buena razón: cambia un poco de tiempo de preparación por mucha previsibilidad.

## También conocido como

Contexto nuevo (fresh context), fixture privado (private fixture). Gerard Meszaros usa estos nombres en *xUnit Test Patterns*, donde el fixture nuevo es una de las dos estrategias básicas de fixture; la otra es el [Fixture compartido](../fixture-compartido/).

## Intención

Hacer que cada prueba sea independiente de todas las demás, y de sus propias ejecuciones anteriores, construyendo un [fixture de prueba](https://en.wikipedia.org/wiki/Test_fixture) completamente nuevo para su uso exclusivo.

## Problema

Un equipo prueba un servicio de reserva de citas para una cadena de clínicas. Para ahorrar esfuerzo, las primeras pruebas comparten un objeto de calendario creado al inicio del archivo. La prueba «reserva el horario de las 9:00» se ejecuta primero y pasa. La prueba «lista los horarios libres del lunes» espera ocho horarios y también pasa, pero solo porque le toca ejecutarse en segundo lugar y su autora contó la reserva de las 9:00 al escribirla. Meses después, alguien añade una prueba que cancela una reserva, el orden del ejecutor cambia, y «lista los horarios libres» empieza a fallar los martes en la integración continua pero nunca en el portátil de nadie.

Meszaros cataloga esta familia de fallos bajo el mal olor de la prueba errática. Las pruebas que interactúan fallan cuando otra prueba cambia el estado compartido. Una prueba solitaria pasa en la suite completa pero falla cuando se ejecuta sola, porque dependía en secreto de una preparación que hizo otra prueba. Una prueba irrepetible pasa en la primera ejecución y falla en la segunda, porque la primera ejecución dejó datos en una base de datos. Cada una desperdicia horas, y cada una erosiona la confianza en la suite hasta que la gente empieza a volver a ejecutar las pruebas fallidas en lugar de leerlas, que es como empieza una cultura de [Prueba intermitente](../prueba-intermitente/).

La causa de fondo en cada caso es la misma: estado que sobrevive a una sola prueba.

## Contexto y fuerzas

- **El aislamiento les da significado a los fallos.** Si una prueba solo puede fallar por su propio código y el SUT, una prueba en rojo siempre significa algo.
- **La preparación cuesta tiempo.** Construir un fixture por prueba repite trabajo, y para bases de datos o sistemas externos eso puede ser lento.
- **Las pruebas deberían poder leerse solas.** Quien lee debería entender el estado inicial de una prueba sin desplazarse por otras pruebas ni recordar qué se ejecutó antes.
- **El paralelismo necesita independencia.** Los ejecutores modernos ejecutan las pruebas de forma concurrente; el estado mutable compartido lo hace inseguro.
- **Algunos fixtures persisten por sí solos.** Cualquier cosa escrita en una base de datos, un sistema de archivos o una cola sobrevive a la prueba a menos que alguien la quite.
- **La repetición se cuela.** Construir todo por prueba puede llevar a preparación copiada y pegada, que es un coste de mantenimiento en sí.

## Solución

Diseña cada prueba para que el fixture que usa se cree durante la ejecución de esa prueba y nunca se reutilice, ni por pruebas posteriores ni por ejecuciones posteriores. Constrúyelo en la fase de preparación de la [Prueba en cuatro fases](../prueba-en-cuatro-fases/), úsalo en las fases de ejercicio y verificación, y deja que el desmontaje lo elimine.

Meszaros distingue dos variantes según cómo muere el fixture:

- **Fixture nuevo transitorio.** El fixture vive solo en memoria: objetos simples, [Objetos falsos](../objeto-falso/), almacenes en memoria. Cuando termina la prueba, se sueltan las referencias y la recolección de basura es el desmontaje. Este es el caso barato y común.
- **Fixture nuevo persistente.** El fixture incluye algo que sobrevive a las referencias del proceso, típicamente filas en una base de datos o archivos en disco. La prueba de todas formas debe usarlo una vez, pero hay que desmontarlo explícitamente (borrando filas, revirtiendo una transacción, eliminando un esquema) o hacerlo único para que las ejecuciones posteriores no choquen con él.

La preparación misma se puede hacer en tres estilos:

- **Preparación en línea**: la prueba construye todo en su propio cuerpo. La más explícita, la más repetitiva.
- **Preparación delegada**: la prueba llama a funciones auxiliares, como una [Madre de objetos](../madre-de-objetos/) o un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/), con nombres que revelan la intención.
- **Preparación implícita**: un hook `beforeEach` construye el fixture para cada prueba de un grupo. Menos repetición, pero el estado inicial queda fuera de la vista.

## Estructura

```mermaid
sequenceDiagram
    participant R as Test runner
    participant H as beforeEach / afterEach
    participant T1 as Test A
    participant T2 as Test B
    R->>H: setup
    H-->>T1: new fixture #1
    R->>T1: run
    R->>H: teardown fixture #1
    R->>H: setup
    H-->>T2: new fixture #2
    R->>T2: run
    R->>H: teardown fixture #2
```

Cada prueba recibe su propia instancia del fixture. El fixture número 1 ya no existe antes de que empiece la prueba B, así que nada de lo que hizo la prueba A puede afectar a la prueba B. Con un fixture persistente, el paso de desmontaje hace trabajo real; con uno transitorio, puede estar vacío.

## Ejemplo

El servicio que se prueba reserva citas en horarios y rechaza las reservas dobles. Su repositorio es una interfaz para que las pruebas unitarias puedan usar un falso en memoria y las pruebas de integración puedan usar PostgreSQL.

```typescript
export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  startsAt: Date;
}

export interface AppointmentStore {
  insert(appointment: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

export class SlotTakenError extends Error {}

export class BookingService {
  constructor(private readonly store: AppointmentStore, private readonly newId: () => string) {}

  async book(clinicId: string, patientId: string, startsAt: Date): Promise<Appointment> {
    if (await this.store.findByClinicAndStart(clinicId, startsAt)) {
      throw new SlotTakenError(`${clinicId} is already booked at ${startsAt.toISOString()}`);
    }
    const appointment = { id: this.newId(), clinicId, patientId, startsAt };
    await this.store.insert(appointment);
    return appointment;
  }
}

export class InMemoryAppointmentStore implements AppointmentStore {
  private readonly rows: Appointment[] = [];
  async insert(a: Appointment) { this.rows.push({ ...a }); }
  async findByClinicAndStart(clinicId: string, startsAt: Date) {
    return this.rows.find((r) => r.clinicId === clinicId && r.startsAt.getTime() === startsAt.getTime());
  }
  async listForDay(clinicId: string, day: string) {
    return this.rows.filter((r) => r.clinicId === clinicId && r.startsAt.toISOString().startsWith(day));
  }
}
```

Un fixture nuevo transitorio. `beforeEach` construye un almacén nuevo, una secuencia de IDs nueva y un servicio nuevo para cada prueba. Después, cada prueba prepara el estado extra que necesite, en su propio cuerpo.

```typescript
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

describe("BookingService", () => {
  let store: InMemoryAppointmentStore;
  let service: BookingService;

  beforeEach(() => {
    store = new InMemoryAppointmentStore();
    let next = 0;
    service = new BookingService(store, () => `apt_${++next}`);
  });

  const monday9am = new Date("2026-06-01T09:00:00Z");

  test("books a free slot", async () => {
    const appointment = await service.book("clinic_north", "pat_1", monday9am);

    assert.equal(appointment.id, "apt_1");
    assert.equal((await store.listForDay("clinic_north", "2026-06-01")).length, 1);
  });

  test("refuses to double-book a slot", async () => {
    await service.book("clinic_north", "pat_1", monday9am);

    await assert.rejects(service.book("clinic_north", "pat_2", monday9am), SlotTakenError);
  });

  test("an empty day has no appointments", async () => {
    // Passes in any order, because this test never sees the bookings above.
    assert.deepEqual(await store.listForDay("clinic_north", "2026-06-01"), []);
  });
});
```

Un fixture nuevo persistente para el almacén respaldado por PostgreSQL. Cada prueba recibe su propio esquema, creado y migrado antes de la prueba y eliminado después, para que las pruebas puedan ejecutarse en paralelo contra un solo servidor de base de datos y una ejecución que se cayó no deje nada con lo que una ejecución posterior pueda tropezar.

```typescript
import { randomUUID } from "node:crypto";

interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): Promise<void>;
}

declare function connect(options: { searchPath: string }): Promise<Sql>;
declare function migrate(sql: Sql): Promise<void>;
declare class PostgresAppointmentStore implements AppointmentStore {
  constructor(sql: Sql);
  insert(a: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

async function withFreshSchema<T>(run: (store: AppointmentStore) => Promise<T>): Promise<T> {
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect({ searchPath: "public" });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const sql = await connect({ searchPath: schema });
  try {
    await migrate(sql);
    return await run(new PostgresAppointmentStore(sql));
  } finally {
    await sql.release();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.release();
  }
}

test("postgres store: refuses to double-book a slot", () =>
  withFreshSchema(async (store) => {
    const service = new BookingService(store, randomUUID);
    const slot = new Date("2026-06-01T09:00:00Z");
    await service.book("clinic_north", "pat_1", slot);
    await assert.rejects(service.book("clinic_north", "pat_2", slot), SlotTakenError);
  }));
```

Crear un esquema y ejecutar las migraciones por prueba es la opción más lenta. Las alternativas más baratas, en orden aproximado de velocidad creciente, son truncar las tablas en el desmontaje, envolver cada prueba en una [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction) que se revierte, y darle a cada prueba claves únicas (un ID de clínica nuevo por prueba) para que sus filas no puedan chocar con las de nadie más, incluso sin limpieza.

## Cuándo usarlo

- Por defecto, para las pruebas unitarias. Construir objetos en memoria es lo bastante rápido como para que compartirlos rara vez valga el riesgo.
- Siempre que las pruebas muten el fixture: reservar, cancelar, actualizar saldos, consumir mensajes.
- Cuando las pruebas se ejecutan en paralelo o en orden aleatorio, algo que los ejecutores modernos hacen cada vez más por defecto.
- Cuando te han dado problemas las pruebas que interactúan, solitarias o irrepetibles y necesitas recuperar la confianza en la suite.
- Cuando la prueba debería documentar sus propias precondiciones para que quien lee pueda entenderla de forma aislada.
- Para pruebas de integración contra una base de datos, usando la variante persistente con reversión de transacciones o claves únicas.

## Cuándo no usarlo

- El fixture es de verdad caro y de solo lectura, por ejemplo un conjunto de datos de referencia grande, un servidor de aplicaciones arrancado o un modelo compilado. Un [Fixture compartido](../fixture-compartido/), idealmente inmutable, es el mejor intercambio.
- El coste de la preparación domina tanto la suite que quienes desarrollan dejan de ejecutar las pruebas. Mide primero, después comparte solo la parte cara e inmutable.
- La prueba es un escenario deliberado de extremo a extremo cuyos pasos se construyen unos sobre otros. Hazla una prueba con varios pasos en lugar de varias pruebas que dependen en secreto unas de otras.
- El entorno no se puede recrear de forma barata en absoluto, como una cuenta de sandbox de un tercero. Aísla con claves únicas dentro de él en lugar de recrearlo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las pruebas son independientes: el orden, el paralelismo y las nuevas ejecuciones no importan | La preparación se ejecuta una vez por prueba, lo que es lento para fixtures pesados |
| Los fallos apuntan a la prueba y al SUT, nunca a un vecino | Los fixtures persistentes necesitan un desmontaje fiable o claves únicas |
| Cada prueba documenta su propio estado inicial | El código de preparación repetido puede crecer a menos que se factorice en funciones auxiliares |
| Fomenta fixtures pequeños y mínimos | La preparación implícita en `beforeEach` puede esconder de qué depende una prueba |
| Hace seguro ejecutar cualquier prueba sola | Las bases de datos o contenedores por prueba pueden saturar los recursos de CI |

La tensión central es aislamiento frente a velocidad. Un fixture nuevo compra la certeza de que el resultado de una prueba depende solo de la prueba, y lo paga con tiempo de preparación. Para fixtures en memoria ese coste es despreciable y la decisión es fácil. Para fixtures persistentes, reduce el coste antes de renunciar al aislamiento: revierte transacciones en lugar de recrear esquemas, usa claves únicas en lugar de limpieza, comparte solo las partes inmutables y caras (un servidor de base de datos, un contenedor) mientras mantienes nuevos los datos dentro de ellas. Ese híbrido te da la mayor parte de la velocidad de un fixture compartido con la mayor parte de la seguridad de un fixture nuevo.

## Notas de implementación

- **Construye en la preparación, no al cargar el módulo.** Un `const store = new Store()` al inicio de un archivo de pruebas es un fixture compartido disfrazado. Declara con `let` y asigna en `beforeEach`.
- **Mantén mínimos los fixtures.** Construye solo lo que necesita la prueba. Meszaros llama a esto un fixture mínimo; un fixture de propósito general cuya preparación comparten todas las pruebas es difícil de leer y frágil.
- **Prefiere la preparación delegada a los bloques `beforeEach` grandes.** `const order = anOrder().withItems(2).build()` dentro de la prueba es nuevo y legible.
- **Controla el no determinismo.** Un fixture nuevo con un reloj real o IDs aleatorios todavía puede ser irrepetible. Inyecta un reloj fijo y un generador de IDs determinista.
- **Haz robusto el desmontaje.** Usa `finally` o `afterEach` para que una aserción fallida aun así limpie. Prefiere un desmontaje que tolere una preparación parcial.
- **Cuidado con los globales escondidos.** Los singletons, las cachés a nivel de módulo, las variables de entorno y los temporizadores simulados también son estado compartido; reinícialos en cada prueba.

## Usos conocidos

- Los frameworks xUnit ejecutan `setUp` antes de cada método de prueba por diseño: JUnit crea por defecto una nueva instancia de la clase de prueba por cada método de prueba, lo que les da a los campos un valor nuevo cada vez.
- Jest, Vitest, Mocha y el ejecutor de pruebas integrado de Node ofrecen los hooks `beforeEach` y `afterEach` para la preparación y el desmontaje por prueba.
- Los fixtures de pytest tienen por defecto alcance de función, lo que crea un fixture nuevo para cada función de prueba.
- `TestCase` de Django envuelve cada prueba en una transacción y la revierte, un fixture nuevo persistente a nivel de base de datos.
- Testcontainers permite que las suites arranquen bases de datos y brokers desechables, a menudo por clase de prueba, con datos nuevos por prueba.

## Patrones relacionados

- [Fixture compartido](../fixture-compartido/): la estrategia opuesta, que reutiliza un fixture entre pruebas por velocidad.
- [Prueba en cuatro fases](../prueba-en-cuatro-fases/): preparación, ejercicio, verificación, desmontaje; un fixture nuevo vive por completo dentro de una ejecución de estas fases.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): el paso de preparar es donde se construye un fixture nuevo.
- [Madre de objetos](../madre-de-objetos/): una función auxiliar de preparación delegada que entrega objetos de fixture ya hechos.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): construye objetos de fixture nuevos con solo los detalles relevantes explícitos.
- [Objeto falso](../objeto-falso/): abarata los fixtures nuevos reemplazando la infraestructura lenta por implementaciones en memoria.
- [Prueba hermética](../prueba-hermética/): extiende el aislamiento de las otras pruebas al mundo exterior.
- [Prueba intermitente](../prueba-intermitente/): el antipatrón que el estado compartido sobrante produce tan a menudo.

## Referencias y lecturas adicionales

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, «Fresh Fixture», xunitpatterns.com. <http://xunitpatterns.com/Fresh%20Fixture.html>
- Gerard Meszaros, «Erratic Test», xunitpatterns.com. <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, «Eradicating Non-Determinism in Tests», martinfowler.com, 2011. <https://martinfowler.com/articles/nonDeterminism.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- Documentación de pytest, «How to use fixtures». <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Documentación de Jest, «Setup and Teardown». <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide. <https://junit.org/junit5/docs/current/user-guide/>
- Wikipedia, «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
