---
title: Combinar funciones en clase
slug: combinar-funciones-en-clase
category: refactorings
kind: refactoring
summary: Cuando varias funciones operan sobre el mismo conjunto de datos, reúne los datos y esas funciones en una clase para que la lógica compartida tenga un solo hogar.
aliases:
  - Combine Functions into Class
tags:
  - refactoring
  - classes
  - cohesion
  - encapsulation
related:
  - combinar-funciones-en-transformación
  - encapsular-registro
  - mover-función
  - extraer-clase
  - introducir-objeto-parámetro
  - envidia-de-funcionalidad
  - modelo-de-dominio-anémico
  - código-duplicado
---
# Combinar funciones en clase

## Resumen

Combinar funciones en clase encuentra un grupo de funciones que trabajan todas sobre los mismos datos, normalmente porque todas reciben el mismo registro como primer argumento, y las mueve, junto con esos datos, a una clase. Entonces los llamadores le piden al objeto lo que necesitan en lugar de pasar los datos crudos a funciones libres. La clase le da un hogar a la lógica compartida, quita los argumentos repetidos y hace visible el grupo como un concepto. Se añadió al catálogo en la segunda edición de *Refactoring* de Martin Fowler.

## Motivación

Las clases son la forma básica en que los lenguajes orientados a objetos empaquetan los datos con las operaciones sobre ellos. Cuando ves un conjunto de funciones que siguen metiéndose en el mismo registro, estás viendo una clase que todavía no se ha escrito. Señales típicas:

- Varias funciones reciben el mismo objeto, o el mismo puñado de valores, como primer parámetro.
- El mismo valor derivado se calcula en más de un módulo: «cargo base», «horas extra», «existencias disponibles». A veces con la misma fórmula, a veces con fórmulas sutilmente distintas.
- Alguien ya extrajo un auxiliar para uno de esos cálculos, pero vive en un archivo de utilidades que la mitad de los llamadores no conoce.

La motivación de Fowler trata en parte de quitar la duplicación y en parte de la comunicación. Poner las funciones en una clase les da una referencia compartida a los datos, así que puedes quitar el argumento repetido de cada llamada. También les da a los demás desarrolladores un lugar obvio donde buscar, y añadir, lógica sobre esos datos. Eso es la [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) en su forma más práctica.

Hay un segundo beneficio, más silencioso. En cuanto los datos viven dentro de un objeto, el objeto controla cómo se leen y se cambian. Eso abre la puerta a las refactorizaciones del capítulo de encapsulamiento de Fowler, y significa que un valor derivado nunca puede quedar desactualizado: se calcula a partir del estado actual cada vez que lo pides.

### ¿Clase o transformación?

El catálogo ofrece una alternativa para el mismo olor: [Combinar funciones en transformación](../combinar-funciones-en-transformación/). Una transformación toma el registro crudo y devuelve un registro nuevo con todos los valores derivados añadidos como campos. Las dos refactorizaciones resuelven el mismo problema de duplicación, y la regla de Fowler para elegir entre ellas trata de la mutación:

- Si los datos de origen se **actualizan** en algún lugar del código, usa una clase. Una transformación copia los valores derivados en un momento dado; si después alguien cambia el origen, las copias quedan mal. Una clase recalcula a partir del estado actual.
- Si los datos son de **solo lectura** después de llegar, y sobre todo los pasas a plantillas, serializadores u otros pipelines que esperan datos simples, una transformación encaja bien y mantiene los datos como un valor simple.

La elección también sigue el estilo del código. Un equipo que se apoya en registros inmutables y pipelines funcionales va a encontrar más naturales las transformaciones; un equipo con un modelo de dominio rico va a preferir las clases.

## Mecánica

1. **Encapsula los datos compartidos.** Aplica [Encapsular registro](../encapsular-registro/) al registro que las funciones tienen en común, para que la clase nueva lo envuelva. Si los datos todavía no están agrupados (las funciones reciben valores sueltos), usa primero [Introducir objeto parámetro](../introducir-objeto-parámetro/).
2. **Mueve a la clase cada función que usa el registro** con [Mover función](../mover-función/). El parámetro que antes llevaba el registro desaparece, porque ahora la función lo lee de `this`. Los otros parámetros se quedan.
3. **Busca lógica fuera de estas funciones que manipule los datos.** Los llamadores que calculan algo a partir del registro en línea son candidatos: aplica [Extraer función](../extraer-función/) a esa lógica, y después muévela también a la clase.
4. **Ejecuta las pruebas después de cada movimiento.** Cada movimiento es pequeño e independiente, así que una prueba que falla apunta directo al último cambio.

Si hay muchos llamadores, deja las antiguas funciones libres como delegados delgados mientras los migras, y después borra los delegados con [Integrar función](../integrar-función/).

## Ejemplo

Una empresa de contratación de personal importa registros de turnos de un servicio de control de horas. Tres partes distintas del sistema los usan: la exportación de nómina, el panel de los responsables y el módulo de retención de impuestos. Cada una calcula el pago por su cuenta.

```typescript
// Shape of the data as it comes from the time-tracking API.
export interface ShiftRecord {
  employeeId: string;
  date: string; // ISO date, e.g. "2026-11-26"
  hoursWorked: number;
  hourlyRateCents: number;
  publicHoliday: boolean;
}

// payroll-export.ts
export function grossPayCents(shift: ShiftRecord): number {
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  const multiplier = shift.publicHoliday ? 2 : 1;
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents * multiplier);
}

// manager-dashboard.ts
export function overtimeHours(shift: ShiftRecord): number {
  return shift.hoursWorked > 8 ? shift.hoursWorked - 8 : 0;
}

// tax-withholding.ts
export function taxablePayCents(shift: ShiftRecord): number {
  // Holiday premium above base pay is untaxed under the company's (fictional) agreement.
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents);
}
```

El umbral de 8 horas y el multiplicador de 1,5 por horas extra aparecen en tres archivos. Cuando la empresa negocie una jornada de 7,5 horas, alguien va a actualizar dos de ellos.

**Paso 1: encapsula el registro.** Crea una clase que guarde el registro. Mantén privados los datos originales y expón accesores de lectura para los campos que usan los llamadores.

```typescript
export class Shift {
  readonly #record: ShiftRecord;

  constructor(record: ShiftRecord) {
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }
  get hourlyRateCents(): number {
    return this.#record.hourlyRateCents;
  }
  get publicHoliday(): boolean {
    return this.#record.publicHoliday;
  }
}
```

**Paso 2: mueve las funciones dentro.** Empieza por la más simple, `overtimeHours`, luego extrae el cálculo compartido de «horas normales más horas extra» conforme se revela, y mueve encima de él las dos funciones de pago.

```typescript
const STANDARD_DAY_HOURS = 8;
const OVERTIME_MULTIPLIER = 1.5;
const HOLIDAY_MULTIPLIER = 2;

export class Shift {
  #record: ShiftRecord; // no longer readonly: correctHours replaces it

  constructor(record: ShiftRecord) {
    if (record.hoursWorked < 0 || record.hoursWorked > 24) {
      throw new RangeError(`Invalid hoursWorked ${record.hoursWorked} for ${record.employeeId}`);
    }
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }

  get regularHours(): number {
    return Math.min(this.hoursWorked, STANDARD_DAY_HOURS);
  }

  get overtimeHours(): number {
    return Math.max(this.hoursWorked - STANDARD_DAY_HOURS, 0);
  }

  get basePayCents(): number {
    const weightedHours = this.regularHours + this.overtimeHours * OVERTIME_MULTIPLIER;
    return Math.round(weightedHours * this.#record.hourlyRateCents);
  }

  get grossPayCents(): number {
    return this.#record.publicHoliday ? this.basePayCents * HOLIDAY_MULTIPLIER : this.basePayCents;
  }

  get taxablePayCents(): number {
    return this.basePayCents;
  }

  correctHours(hoursWorked: number, reason: string): void {
    if (reason.trim() === "") throw new Error("A correction needs a reason");
    this.#record = { ...this.#record, hoursWorked };
  }
}
```

Fíjate en que `#record` perdió su modificador `readonly` cuando llegó `correctHours`. Ese cambio registra una decisión de diseño: estos datos ahora cambian después de llegar, que es justo el caso donde Fowler recomienda una clase en lugar de una transformación. La corrección de un responsable actualiza las horas, y cada valor derivado (`overtimeHours`, `grossPayCents`, `taxablePayCents`) la refleja de inmediato, porque ninguno está guardado.

**Paso 3: actualiza los llamadores.** Cada módulo envuelve los registros en la frontera y le pregunta al objeto.

```typescript
declare const timeTracking: { fetchShifts(month: string): Promise<ShiftRecord[]> };

const shifts = (await timeTracking.fetchShifts("2026-11")).map((r) => new Shift(r));

// payroll-export.ts
const payrollRows = shifts.map((s) => ({
  employeeId: s.employeeId,
  date: s.date,
  grossPay: (s.grossPayCents / 100).toFixed(2),
}));

// manager-dashboard.ts
const overtimeByEmployee = Map.groupBy(shifts, (s) => s.employeeId);
for (const [employeeId, employeeShifts] of overtimeByEmployee) {
  const total = employeeShifts.reduce((sum, s) => sum + s.overtimeHours, 0);
  if (total > 10) console.warn(`${employeeId} worked ${total} overtime hours this month`);
}

// tax-withholding.ts
const taxableTotal = shifts.reduce((sum, s) => sum + s.taxablePayCents, 0);
```

El umbral y los multiplicadores ahora aparecen una sola vez. La clase se puede probar de forma unitaria con un puñado de registros, y las preguntas nuevas sobre un turno, como «¿este turno rompió la regla del periodo de descanso?», tienen un lugar obvio a dónde ir.

## Cuándo usarlo

- **Cuando tres o más funciones reciben el mismo registro como su argumento principal.** Dos pueden ser una coincidencia; tres son un grupo.
- **Cuando el mismo valor derivado se calcula en varios lugares.** Mover el cálculo a la clase quita el [Código duplicado](../código-duplicado/) y el riesgo de fórmulas divergentes.
- **Cuando los datos de origen se cambian después de crearse.** Los valores derivados en una clase siempre se calculan a partir del estado actual, así que no pueden quedar desactualizados.
- **Cuando el código cliente muestra [Envidia de funcionalidad](../envidia-de-funcionalidad/)** hacia un registro: sigue metiéndose en los campos del registro para calcular algo que el registro podría contestar por sí mismo.
- **Cuando quieres un solo lugar para imponer las invariantes.** Un constructor y unos cuantos métodos modificadores pueden rechazar datos inválidos que las funciones libres tendrían que verificar cada una.

## Cuándo no usarlo

- **Cuando los datos son de solo lectura y se consumen como datos simples.** Si los registros fluyen por un pipeline hacia plantillas, respuestas JSON u otros serializadores, [Combinar funciones en transformación](../combinar-funciones-en-transformación/) los mantiene como objetos simples y evita envolver y desenvolver en cada frontera.
- **Cuando las funciones solo comparten un tipo, no un propósito.** Diez auxiliares sin relación que resulta que aceptan un `User` no pertenecen a una sola clase `User`. Ese camino lleva a una [Clase grande](../clase-grande/) que sabe de facturación, notificaciones y permisos a la vez.
- **Cuando los datos cruzan una frontera de serialización constantemente.** Las clases con campos privados no sobreviven como instancias a `JSON.stringify` ni a `structuredClone`. Si cada llamada a función va precedida de un parseo y seguida de un stringify, un registro simple con funciones puede ser más sencillo.
- **Cuando la lógica en realidad pertenece a otro objeto.** Si un cálculo de «horas extra» depende más del contrato de la persona empleada que del turno, moverlo a `Shift` es el hogar equivocado. Sigue los datos que la lógica usa más.
- **Cuando el código del equipo es funcional a propósito.** En un código construido sobre registros inmutables y funciones libres, una sola clase introducida para un grupo puede sorprender más que la duplicación. Un módulo que exporta las funciones junto al tipo, o una transformación, puede encajar mejor.

## Patrones relacionados

- [Combinar funciones en transformación](../combinar-funciones-en-transformación/): la alternativa para el mismo olor; añade los valores derivados a una copia de los datos en lugar de envolverlos. Prefiérela para los datos de solo lectura.
- [Encapsular registro](../encapsular-registro/): el primer paso de la mecánica, que convierte el registro crudo en un objeto que controla el acceso.
- [Mover función](../mover-función/): el paso que se repite para cada función que se une a la clase.
- [Extraer clase](../extraer-clase/): la dirección opuesta; separa responsabilidades de una clase existente que creció demasiado.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): el paso preparatorio cuando las funciones comparten valores sueltos en lugar de un registro.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el olor del código que usa los datos de otro objeto más que los suyos, que esta refactorización cura.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón de clases de datos con toda la lógica en otro sitio; combinar funciones en clases es una salida.
- [Código duplicado](../código-duplicado/): el olor que a menudo revela, para empezar, la clase que falta.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Combine Functions into Class y la contrasta con Combine Functions into Transform. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Combine Functions into Class», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, «Combine Functions into Transform», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. Por qué los datos sin comportamiento tienden a dispersar la lógica entre servicios. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, «TellDontAsk», martinfowler.com. El principio detrás de mover el comportamiento junto a los datos que usa. <https://martinfowler.com/bliki/TellDontAsk.html>
- Rebecca Wirfs-Brock y Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002. Cómo asignar responsabilidades a los objetos que tienen la información relevante.
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. El principio Information Expert (experto en información): dale una responsabilidad a la clase que tiene la información necesaria para cumplirla.
- Manual de TypeScript, «Classes», incluidos los campos privados y los accesores. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
