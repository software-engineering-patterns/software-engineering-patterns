---
title: Datos bitemporales
slug: datos-bitemporales
category: data
kind: pattern
summary: Registra dos líneas de tiempo independientes para cada hecho, cuándo era verdad en el mundo y cuándo lo sabía el sistema, para que puedas corregir el pasado sin perder lo que creías antes.
aliases:
  - Historia bitemporal
  - Modelado bitemporal
  - Tiempo de validez y tiempo de transacción
  - Bitemporal Data
  - Bitemporal History
  - Bitemporal Modeling
  - Valid Time and Transaction Time
tags:
  - databases
  - history
  - auditing
  - finance
related:
  - tabla-temporal
  - dimensión-de-cambio-lento
  - fuente-de-eventos
  - pista-de-auditoría
  - borrado-lógico
  - objeto-inmutable
  - valor-versionado
---
# Datos bitemporales

## Resumen

Los datos bitemporales guardan cada hecho con dos periodos de tiempo. El tiempo de validez dice cuándo el hecho era verdad en el mundo del negocio. El tiempo de transacción (también llamado tiempo de registro o tiempo del sistema) dice cuándo la base de datos sostenía esa creencia. Las correcciones y los cambios retroactivos nunca sobrescriben nada: cierran la creencia vieja en el tiempo de transacción y agregan una nueva. Eso te permite responder tanto "¿qué era verdad el 1 de marzo?" como "¿qué creíamos, el 15 de marzo, que era verdad el 1 de marzo?", que es exactamente la pregunta que hacen quienes auditan, los reguladores y los sistemas de nómina.

## También conocido como

Historia bitemporal (bitemporal history), modelado bitemporal (bitemporal modeling), tiempo de validez y tiempo de transacción (valid time and transaction time). SQL:2011 llama a los dos ejes tiempo de aplicación y tiempo del sistema.

## Intención

Permitir que un sistema acepte información tardía, retroactiva y correctiva mientras conserva cada estado pasado de su conocimiento, para que cualquier decisión pasada pueda explicarse con los datos que estaban disponibles cuando se tomó.

## Problema

Un sistema de nómina guarda el salario mensual de cada persona empleada. Dana gana $5,000 desde el 1 de enero. El 28 de febrero se ejecuta la nómina y le paga $5,000 por febrero. El 20 de marzo, la aprobación de su gerente por fin llega a recursos humanos (RR. HH.): el aumento de Dana a $5,500 era efectivo desde el 1 de febrero. RR. HH. lo captura.

Ahora mira lo que necesitan distintas personas. La nómina de marzo debe pagar $5,500, más $500 de pago retroactivo por febrero. Para calcular ese pago retroactivo, el sistema debe saber tanto cuál era en realidad el salario de febrero de Dana ($5,500, como sabemos ahora) como cuál se usó cuando se pagó febrero ($5,000, como sabíamos entonces). En junio, Dana disputa su recibo de nómina de febrero. Soporte debe reproducir el recibo exactamente como se produjo, a partir de los datos como estaban el 28 de febrero. Y en una auditoría el año siguiente, alguien preguntará por qué el asiento contable de febrero se ajustó después.

Con un diseño de una sola línea de tiempo, pierdes algo vayas por donde vayas. Si la captura de RR. HH. sobrescribe febrero, el recibo de febrero ya no puede reproducirse y el cálculo del pago retroactivo no tiene un "antes" con qué comparar. Si la captura de RR. HH. lleva fecha del 20 de marzo en una [Tabla temporal](../tabla-temporal/), la historia muestra que el registro cambió el 20 de marzo, pero el salario parece empezar en marzo, y el febrero retroactivo se pierde. Si la captura simplemente lleva fecha del 1 de febrero y se sobrescribe la fila vieja, sabes la verdad pero no que antes creías otra cosa.

## Contexto y fuerzas

- **El mundo y la base de datos no coinciden en el tiempo.** Los cambios a menudo se registran tarde (un contrato con fecha retroactiva), temprano (un cambio de precio programado para el mes siguiente) o mal y luego se corrigen.
- **Las decisiones deben poder reproducirse.** Las facturas, los recibos de nómina, los reportes de riesgo y las declaraciones regulatorias deben poder explicarse usando solo los datos disponibles en su momento.
- **Las correcciones no deben destruir evidencia.** Arreglar un error no debería borrar el hecho de que el error existió y se actuó con base en él.
- **Las consultas se vuelven más difíciles.** Dos periodos por fila significan que cada lectura debe elegir un punto (o un rango) en ambos ejes.
- **Las escrituras se vuelven más difíciles.** Una sola corrección puede partir filas existentes en varios pedazos.
- **La mayoría de la gente piensa en una sola línea de tiempo.** Las personas desarrolladoras y usuarias necesitan un vocabulario claro o el modelo se vuelve una fuente de errores.

## Solución

Dale a cada fila cuatro marcas de tiempo, que forman dos intervalos semiabiertos:

- **Tiempo de validez** `[validFrom, validTo)`: el periodo durante el cual el hecho se cumple en el mundo real. Lo eligen las personas usuarias del negocio.
- **Tiempo de transacción** `[recordedFrom, recordedTo)`: el periodo durante el cual la base de datos afirmó esta fila. El sistema lo asigna a partir de su propio reloj, y un fin abierto significa "todavía se cree".

Las filas nunca se actualizan en su lugar excepto para cerrar su tiempo de transacción. Para registrar un cambio en algún rango de tiempo de validez, el sistema:

1. Encuentra las filas creídas actualmente (tiempo de transacción abierto) cuyo tiempo de validez se traslapa con el rango nuevo.
2. Cierra su tiempo de transacción en "ahora".
3. Vuelve a insertar, con un tiempo de transacción que empieza ahora, las partes de su tiempo de validez que el hecho nuevo no cubre, con sus valores viejos.
4. Inserta el hecho nuevo para su rango de tiempo de validez, con un tiempo de transacción que empieza ahora.

Las lecturas especifican ambas coordenadas. "A tiempo de validez V, según se sabía en el tiempo de transacción K" selecciona la fila cuyo intervalo de validez contiene V y cuyo intervalo de transacción contiene K. Los atajos comunes son "conocimiento actual" (K = ahora) y "como se reportó" (K = el momento en que se ejecutó un reporte).

Los participantes son:

- **Registro bitemporal**: el hecho más sus dos intervalos.
- **Escritor**: aplica los cambios y las correcciones mediante el algoritmo de partir y cerrar, nunca sobrescribiendo.
- **Reloj**: la fuente del tiempo de transacción, propiedad del sistema, nunca de quienes llaman.
- **Capa de consultas**: expone lecturas parametrizadas por el tiempo de validez y el momento de conocimiento.

Compáralo con sus vecinos. Una [Tabla temporal](../tabla-temporal/) te da solo el tiempo de transacción, mantenido por la base de datos. Una [Dimensión de cambio lento](../dimensión-de-cambio-lento/) de tipo 2 normalmente te da solo el tiempo de validez (fechas efectivas) en un almacén de datos, y sobrescribe o anexa sin registrar las correcciones como correcciones. La [Fuente de eventos](../fuente-de-eventos/) registra el tiempo de transacción de forma natural (el momento en que se anexa el evento) y puede llevar el tiempo de validez como una "fecha efectiva" en el contenido del evento, lo que la hace una buena base para las proyecciones bitemporales.

## Estructura

```mermaid
flowchart TB
    subgraph K1["Known Jan 1 to Mar 20 (closed)"]
        A["Salary 5,000<br/>valid Jan 1 to forever"]
    end
    subgraph K2["Known from Mar 20 (current)"]
        B["Salary 5,000<br/>valid Jan 1 to Feb 1"]
        C["Salary 5,500<br/>valid Feb 1 to forever"]
    end
    Q1["Query: valid Feb 15, known Feb 28"] --> A
    Q2["Query: valid Feb 15, known now"] --> C
```

Antes del 20 de marzo el sistema tiene una creencia, la fila A. El 20 de marzo el aumento retroactivo cierra A en el tiempo de transacción y la reemplaza con dos filas: B conserva la parte de la validez de A que el aumento no toca, y C registra el aumento desde el 1 de febrero. Una consulta sobre febrero según se sabía el 28 de febrero todavía encuentra A y devuelve $5,000. La misma pregunta hecha con el conocimiento actual encuentra C y devuelve $5,500. La diferencia entre esas dos respuestas es el pago retroactivo.

## Ejemplo

Este almacén en memoria muestra claramente el algoritmo. Un sistema en producción pondría la misma lógica en SQL contra una tabla con las cuatro columnas, o usaría una base de datos con soporte bitemporal nativo. El tiempo de validez usa fechas de calendario como cadenas `YYYY-MM-DD`, que se comparan correctamente como cadenas. El tiempo de transacción usa milisegundos desde la época.

```typescript
type BusinessDate = string; // "YYYY-MM-DD"
const END_OF_TIME: BusinessDate = "9999-12-31";

interface BitemporalRow<T> {
  key: string;
  value: T;
  validFrom: BusinessDate;
  validTo: BusinessDate;   // exclusive
  recordedFrom: number;
  recordedTo: number;      // exclusive; Infinity while still believed
}

export class BitemporalStore<T> {
  private rows: BitemporalRow<T>[] = [];

  constructor(private readonly clock: () => number = Date.now) {}

  /** Assert that `value` holds for `key` during [validFrom, validTo). */
  assert(key: string, value: T, validFrom: BusinessDate, validTo: BusinessDate = END_OF_TIME): void {
    if (validFrom >= validTo) throw new Error("validFrom must be before validTo");
    const now = this.clock();
    const overlapping = this.rows.filter(
      (r) => r.key === key && r.recordedTo === Infinity && r.validFrom < validTo && validFrom < r.validTo,
    );

    const additions: BitemporalRow<T>[] = [];
    for (const old of overlapping) {
      old.recordedTo = now; // we no longer believe this row as a whole
      if (old.validFrom < validFrom) {
        additions.push({ ...old, validTo: validFrom, recordedFrom: now, recordedTo: Infinity });
      }
      if (validTo < old.validTo) {
        additions.push({ ...old, validFrom: validTo, recordedFrom: now, recordedTo: Infinity });
      }
    }
    additions.push({ key, value, validFrom, validTo, recordedFrom: now, recordedTo: Infinity });
    this.rows.push(...additions);
  }

  /** What was true at `validAt`, according to what we knew at `knownAt`. */
  get(key: string, validAt: BusinessDate, knownAt: number = this.clock()): T | undefined {
    return this.rows.find(
      (r) =>
        r.key === key &&
        r.validFrom <= validAt && validAt < r.validTo &&
        r.recordedFrom <= knownAt && knownAt < r.recordedTo,
    )?.value;
  }

  /** Full audit history for a key, oldest belief first. */
  history(key: string): readonly BitemporalRow<T>[] {
    return this.rows
      .filter((r) => r.key === key)
      .sort((a, b) => a.recordedFrom - b.recordedFrom || a.validFrom.localeCompare(b.validFrom));
  }
}
```

Ahora el escenario de la nómina. Un reloj controlable toma el lugar del paso del tiempo real.

```typescript
interface Salary { monthlyCents: number; currency: "USD" }

let now = Date.parse("2026-01-01T09:00:00Z");
const salaries = new BitemporalStore<Salary>(() => now);

salaries.assert("emp-1042", { monthlyCents: 500_000, currency: "USD" }, "2026-01-01");

// February payroll runs; remember exactly when.
now = Date.parse("2026-02-28T18:00:00Z");
const februaryRunAt = now;
const paidForFebruary = salaries.get("emp-1042", "2026-02-15", februaryRunAt)!; // 5,000.00

// March 20: HR records a raise effective February 1.
now = Date.parse("2026-03-20T11:30:00Z");
salaries.assert("emp-1042", { monthlyCents: 550_000, currency: "USD" }, "2026-02-01");

function backPayCents(employeeId: string, month: BusinessDate, paidAt: number): number {
  const paid = salaries.get(employeeId, month, paidAt);
  const owed = salaries.get(employeeId, month); // current knowledge
  return (owed?.monthlyCents ?? 0) - (paid?.monthlyCents ?? 0);
}

console.log(paidForFebruary.monthlyCents);                          // 500000
console.log(salaries.get("emp-1042", "2026-02-15")?.monthlyCents);  // 550000
console.log(backPayCents("emp-1042", "2026-02-15", februaryRunAt)); // 50000
console.log(salaries.get("emp-1042", "2026-01-15")?.monthlyCents);  // 500000, January untouched
```

Cada pregunta del planteamiento del problema tiene una respuesta directa. El recibo de febrero puede reproducirse consultando con `knownAt` igual al momento de la ejecución. El pago retroactivo es la diferencia entre dos consultas que varían solo en `knownAt`. Y `history` le muestra a quien audita que el sistema creía una cosa hasta el 20 de marzo y otra después.

## Cuándo usarlo

- Los cambios retroactivos son rutina: contratos con fecha retroactiva, operaciones que llegan tarde, lecturas de medidores corregidas, endosos de pólizas de seguro.
- Debes reproducir salidas pasadas (estados de cuenta, recibos de nómina, reportes regulatorios) exactamente como se produjeron, incluso después de corregir los datos subyacentes.
- Debes calcular ajustes, como pagos retroactivos, devoluciones de primas o cifras reexpresadas, como la diferencia entre el conocimiento de "entonces" y el de "ahora".
- Los cambios con fecha futura se capturan por adelantado, como un precio que entra en vigor el mes siguiente.
- Los reguladores o quienes auditan exigen que las correcciones sean visibles como correcciones, no como sobrescrituras silenciosas.

## Cuándo no usarlo

- Los cambios siempre tienen efecto cuando se registran. El tiempo de transacción por sí solo basta; usa una [Tabla temporal](../tabla-temporal/).
- Solo necesitas fechas efectivas para el análisis, y las correcciones son raras y pueden simplemente sobrescribir. Una [Dimensión de cambio lento](../dimensión-de-cambio-lento/) de tipo 2 es más simple.
- Solo necesitas saber quién cambió qué y cuándo. Una [Pista de auditoría](../pista-de-auditoría/) es más barata de construir y de consultar.
- El equipo no puede invertir en la disciplina: cada consulta debe elegir ambos tiempos, y equivocarse en un valor predeterminado produce respuestas plausibles pero incorrectas.
- El volumen de datos es alto y las actualizaciones frecuentes, y nadie hace en realidad preguntas de "según se sabía en".

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las correcciones y los cambios retroactivos nunca destruyen información | Dos intervalos en cada fila hacen más complejos las consultas y los índices |
| Las salidas pasadas se pueden reproducir exactamente | Las escrituras deben partir y cerrar filas correctamente, lo que es fácil de hacer sutilmente mal |
| Los ajustes salen solos como la diferencia de dos consultas | El almacenamiento crece con cada corrección, no solo con cada cambio |
| Los cambios con fecha futura son de primera clase | Las personas desarrolladoras necesitan capacitación y un vocabulario compartido para dos tipos de tiempo |
| Una historia de auditoría sólida: las creencias del sistema son en sí mismas historia | El soporte nativo de las bases de datos es limitado; mucho se construye a mano |

La tensión central está entre la expresividad y la simplicidad cotidiana. Los datos bitemporales pueden responder cualquier pregunta sobre el pasado, incluidas las preguntas sobre los propios errores del sistema, pero hacen que cada pregunta simple ("¿cuál es el salario de Dana?") lleve dos parámetros implícitos. Los equipos que tienen éxito esconden esa complejidad detrás de una capa de consultas pequeña y bien probada con valores predeterminados sensatos (tiempo de validez actual, conocimiento actual) y hacen explícito el parámetro "según se sabía en" solo en los lugares que lo necesitan, como la reproducción de reportes y los cálculos de ajustes.

## Notas de implementación

- **Usa intervalos semiabiertos.** `[from, to)` hace que los periodos adyacentes se toquen sin traslape ni huecos, y hace de "contiene" un simple par de comparaciones. Consulta el [álgebra de intervalos de Allen](https://en.wikipedia.org/wiki/Allen%27s_interval_algebra) para el conjunto completo de relaciones entre intervalos.
- **Sé dueño del reloj de transacciones.** Nunca dejes que quienes llaman proporcionen el tiempo de transacción. Usa la marca de tiempo de la transacción de la base de datos para que todas las filas escritas juntas compartan un mismo instante.
- **Restringe los traslapes.** Dentro del conocimiento actual, una clave no debe tener dos filas con tiempo de validez traslapado. Las restricciones de exclusión de PostgreSQL con tipos de rango, o las claves primarias `WITHOUT OVERLAPS` agregadas en PostgreSQL 18, pueden hacer cumplir esto para un eje.
- **Indexa para la consulta común.** La mayoría de las lecturas usan el conocimiento actual, así que un índice parcial sobre las filas con fin de transacción abierto las mantiene rápidas.
- **Guarda el momento de conocimiento con las salidas.** Cuando generes un recibo de nómina o un reporte, guarda el instante `knownAt` que usaste. Reproducirlo después es entonces una sola consulta.
- **Prueba con tablas de escenarios.** Escribe las pruebas como cuadrículas: dadas estas afirmaciones en estos tiempos, consultar en (validez, conocimiento) devuelve este valor. Las correcciones que parten filas a la mitad son donde viven los errores.
- **Considera la fuente de eventos como el origen.** Los eventos con una fecha efectiva ya llevan ambos tiempos, y las tablas bitemporales pueden reconstruirse a partir de ellos como proyecciones.

## Usos conocidos

- IBM Db2 admite tablas bitemporales que combinan un periodo de tiempo del sistema y un periodo de tiempo de negocio, siguiendo SQL:2011.
- XTDB es una base de datos diseñada alrededor de las consultas bitemporales, con tiempo de validez y tiempo del sistema en cada documento.
- Teradata Database admite tablas temporales con tiempo de validez y tiempo de transacción.
- Los sistemas de administración de pólizas de seguros, de nómina y de operaciones bursátiles suelen usar modelos bitemporales para manejar los endosos, los cambios de pago retroactivos y los registros tardíos de operaciones.

## Patrones relacionados

- [Tabla temporal](../tabla-temporal/): solo tiempo de transacción, mantenido por la base de datos; la mitad de un modelo bitemporal.
- [Dimensión de cambio lento](../dimensión-de-cambio-lento/): filas de dimensión versionadas con fechas efectivas en un almacén de datos, normalmente una sola línea de tiempo.
- [Fuente de eventos](../fuente-de-eventos/): un registro de solo anexión que registra de forma natural el tiempo de transacción y puede llevar el tiempo de validez en los eventos.
- [Pista de auditoría](../pista-de-auditoría/): registra quién hizo qué, una respuesta más ligera cuando no se necesitan las consultas de "según se sabía en".
- [Borrado lógico](../borrado-lógico/): marca solo el borrado; en un modelo bitemporal, un borrado es simplemente un hecho que termina un periodo de tiempo de validez.
- [Objeto inmutable](../objeto-inmutable/): las filas bitemporales son en la práctica inmutables, salvo para cerrar su periodo de transacción.
- [Valor versionado](../valor-versionado/): versionado por tiempo lógico en los almacenes distribuidos, un pariente de un solo eje.

## Referencias y lecturas adicionales

- Martin Fowler, "Bitemporal History", martinfowler.com, 2021. Una introducción clara con ejemplos. <https://martinfowler.com/articles/bitemporal-history.html>
- Richard T. Snodgrass, *Developing Time-Oriented Database Applications in SQL*, Morgan Kaufmann, 2000. PDF gratuito del autor. <https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Tom Johnston y Randall Weis, *Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*, Morgan Kaufmann, 2010.
- Tom Johnston, *Bitemporal Data: Theory and Practice*, Morgan Kaufmann, 2014.
- Krishna Kulkarni y Jan-Eike Michels, "Temporal features in SQL:2011", *ACM SIGMOD Record*, volumen 41, número 3, 2012. <https://doi.org/10.1145/2380776.2380786>
- Martin Fowler, "Temporal Patterns", martinfowler.com. <https://martinfowler.com/eaaDev/timeNarrative.html>
- Documentación de XTDB. <https://docs.xtdb.com/>
- Wikipedia, "Bitemporal modeling". <https://en.wikipedia.org/wiki/Bitemporal_modeling>
- Wikipedia, "Valid time". <https://en.wikipedia.org/wiki/Valid_time>
