---
title: Encapsular variable
slug: encapsular-variable
category: refactorings
kind: refactoring
summary: Haz pasar cada lectura y escritura de datos muy usados por un par de funciones, para que el acceso se pueda controlar, observar y cambiar en un solo lugar.
aliases:
  - Encapsular campo
  - Autoencapsular campo
  - Encapsulate Variable
  - Encapsulate Field
  - Self-Encapsulate Field
tags:
  - refactoring
  - encapsulation
  - mutable-state
  - data
related:
  - encapsular-registro
  - encapsular-colección
  - datos-globales
  - datos-mutables
  - renombrar-variable
  - eliminar-método-de-asignación
  - ocultamiento-de-información
  - singleton
---
# Encapsular variable

## Resumen

Encapsular variable toma datos que el código lee y escribe directamente, como una variable a nivel de módulo, un objeto de configuración compartido o un campo público, y pone delante de ellos una función getter y una función setter. Entonces cada acceso pasa por esas funciones. El primer día nada del comportamiento cambia, pero convertiste una dependencia dispersa e invisible en un único punto de paso donde puedes validar, registrar, copiar o reestructurar los datos. En la primera edición de *Refactoring* de Martin Fowler, las entradas más cercanas eran Encapsulate Field y Self Encapsulate Field.

## Motivación

Las funciones son fáciles de refactorizar. Si quieres renombrar o mover una, puedes dejar la antigua como reenvío mientras los llamadores migran. Los datos son más difíciles. Una variable no tiene cuerpo desde el cual reenviar: cada fragmento de código que la lee o la escribe tiene que cambiar en el mismo momento en que la mueves o la renombras. Para una variable local en una función corta eso es trivial. Para datos con un ámbito amplio, es la diferencia entre un cambio de cinco minutos y una semana de coordinación.

Por eso Fowler trata los datos mutables de ámbito amplio como uno de los principales obstáculos para refactorizar, e incluye los [Datos globales](../datos-globales/) y los [Datos mutables](../datos-mutables/) entre los olores de código. La cura a la que recurre primero es [encapsular](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) los datos detrás de funciones, lo que convierte un problema difícil (reorganizar datos) en uno fácil (reorganizar funciones).

En cuanto todo el acceso fluye por un getter y un setter, se hacen posibles varias cosas:

- **Puedes ver quién cambia los datos.** Pon un breakpoint o una línea de log en el setter, y cada escritura del sistema aparece. Con acceso directo, encontrar el código que sobrescribió un valor significa buscar en todo el código.
- **Puedes validar las escrituras.** Un setter puede rechazar una duración de horario negativa o una zona horaria que el sistema no admite, en el momento de la escritura en lugar de después, lejos de la causa.
- **Puedes controlar la mutación.** El getter puede devolver una copia o una vista de solo lectura para que los llamadores no puedan cambiar el estado compartido a tus espaldas.
- **Puedes cambiar la representación.** En cuanto nadie toca la variable directamente, puedes renombrarla, moverla a una clase, dividirla en dos campos o cargarla desde una base de datos, y solo cambian las dos funciones de acceso.

Esto es el [Ocultamiento de información](../ocultamiento-de-información/), la idea que David Parnas expuso en 1972: pon cada decisión que probablemente cambie detrás de una interfaz para que el resto del sistema no dependa de ella. Encapsular variable la aplica a la decisión más humilde de todas, «¿dónde vive este valor?».

Encapsular también es el primer paso para los datos que tienen estructura. En cuanto un registro está detrás de accesores, [Encapsular registro](../encapsular-registro/) lo puede convertir en una clase, y [Encapsular colección](../encapsular-colección/) puede impedir que los llamadores muten una lista compartida.

## Mecánica

1. **Crea funciones de encapsulamiento para leer y actualizar la variable.** En TypeScript, un módulo que exporta una función `get` y una función `set` es la forma habitual para los datos a nivel de módulo. Para un campo de clase, usa un campo privado con métodos o con los accesores `get` y `set`.
2. **Ejecuta las verificaciones estáticas.** Las funciones nuevas compilan y todavía no hacen nada.
3. **Reemplaza cada referencia directa a la variable con una llamada a la función adecuada.** Prueba después de cada reemplazo, o después de cada archivo. Las lecturas se convierten en llamadas al getter; las asignaciones se convierten en llamadas al setter.
4. **Restringe la visibilidad de la variable.** Deja de exportarla, o marca el campo como `private` (o usa un campo privado con `#`). Cualquier referencia que se te haya pasado ahora no compila, que es el objetivo de este paso. Si un lenguaje o un camino de acceso dinámico no te deja restringirla, renombra la variable a algo obviamente interno y revisa qué se rompe.
5. **Prueba.**
6. **Si el valor es un registro o una colección, decide cómo proteger su contenido.** Encapsular la variable impide reasignarla, pero un llamador que obtiene el objeto todavía puede cambiar sus campos. O devuelve una copia, o devuelve una vista de solo lectura, o ve más allá con [Encapsular registro](../encapsular-registro/) o [Encapsular colección](../encapsular-colección/).

## Ejemplo

Un sistema de citas de una clínica guarda su política de programación de citas en un objeto compartido y mutable. Un endpoint de administración la cambia en tiempo de ejecución, y varios módulos la leen.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

// admin-routes.ts
schedulingPolicy.slotMinutes = body.slotMinutes;
schedulingPolicy.timeZone = body.timeZone;

// availability.ts
const step = schedulingPolicy.slotMinutes + schedulingPolicy.bufferMinutes;

// reminder-job.ts: a "temporary" tweak during a holiday week, never reverted
schedulingPolicy.bufferMinutes = 0;
```

El sistema de módulos de TypeScript ya impide que otros archivos reasignen un binding importado, así que nadie puede escribir `schedulingPolicy = ...` desde fuera. Pero cualquiera puede cambiar sus campos. Un informe de bug dice que las citas se reservan una tras otra sin margen, y encontrar al culpable significa buscar `bufferMinutes =` en cada archivo. No hay validación, así que un error tipográfico en el formulario de administración puede fijar `slotMinutes` en cero y romper la disponibilidad para todos.

**Paso 1: crea las funciones de acceso.** Por ahora conserva el export existente para que el código siga compilando mientras migras.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

export function getSchedulingPolicy(): SchedulingPolicy {
  return schedulingPolicy;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  Object.assign(schedulingPolicy, next);
}
```

**Paso 2: reemplaza las referencias directas, un archivo a la vez.**

```typescript
// admin-routes.ts
setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: body.slotMinutes, timeZone: body.timeZone });

// availability.ts
const policy = getSchedulingPolicy();
const step = policy.slotMinutes + policy.bufferMinutes;
```

El ajuste de días festivos en `reminder-job.ts` es una escritura que nunca debió ocurrir. Convertirla en una llamada al setter la hace visible en la revisión, donde se puede borrar.

**Paso 3: restringe la visibilidad y protege el contenido.** Deja de exportar la variable. Ahora cualquier referencia que se haya pasado es un error de compilación. Después haz que el getter devuelva una copia congelada, y añade validación y un gancho de auditoría al setter.

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  readonly slotMinutes: number;
  readonly bufferMinutes: number;
  readonly timeZone: string;
}

type PolicyListener = (previous: SchedulingPolicy, next: SchedulingPolicy) => void;

let current: SchedulingPolicy = Object.freeze({
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
});

const listeners: PolicyListener[] = [];

export function getSchedulingPolicy(): SchedulingPolicy {
  return current;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  if (!Number.isInteger(next.slotMinutes) || next.slotMinutes < 5 || next.slotMinutes > 240) {
    throw new RangeError(`slotMinutes must be an integer from 5 to 240, got ${next.slotMinutes}`);
  }
  if (!Number.isInteger(next.bufferMinutes) || next.bufferMinutes < 0) {
    throw new RangeError(`bufferMinutes must be a non-negative integer, got ${next.bufferMinutes}`);
  }
  if (!Intl.supportedValuesOf("timeZone").includes(next.timeZone)) {
    throw new RangeError(`Unsupported time zone: ${next.timeZone}`);
  }
  const previous = current;
  current = Object.freeze({ ...next });
  for (const listener of listeners) listener(previous, current);
}

export function onSchedulingPolicyChange(listener: PolicyListener): void {
  listeners.push(listener);
}
```

Como el objeto guardado está congelado y cada actualización lo reemplaza con un objeto congelado nuevo, el getter puede devolverlo directamente: los llamadores no pueden mutarlo, y los modificadores `readonly` hacen que el compilador rechace los intentos. Un llamador que conserva una política antigua mantiene una instantánea consistente en lugar de ver campos que cambian a mitad de un cálculo.

El uso ahora queda así:

```typescript
import {
  getSchedulingPolicy,
  onSchedulingPolicyChange,
  setSchedulingPolicy,
} from "./scheduling-policy.js";

onSchedulingPolicyChange((previous, next) => {
  console.info("scheduling policy changed", { previous, next });
});

setSchedulingPolicy({ ...getSchedulingPolicy(), bufferMinutes: 15 });

try {
  setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: 0 });
} catch (error) {
  console.error((error as Error).message); // slotMinutes must be an integer from 5 to 240, got 0
}
```

La próxima vez que alguien pregunte «¿quién cambió el margen?», el listener contesta. Y si después la política se mueve a una base de datos o pasa a ser por clínica, solo cambia este módulo; el resto del sistema ya llama a `getSchedulingPolicy()`.

**Una variación con campos de clase.** Para un campo público de una clase, los accesores `get` y `set` de TypeScript te dejan encapsular sin cambiar la sintaxis de ninguna llamada: `clinic.capacity = 12` sigue compilando, pero ahora se ejecuta tu setter. Eso es cómodo, y esconde el hecho de que una asignación hace trabajo. Prefiere métodos explícitos cuando el setter valida o tiene efectos secundarios de los que los llamadores deberían estar enterados.

## Cuándo usarlo

- **Cuando los datos se leen o se escriben desde más de un módulo.** Cuanto más amplio el ámbito, más rinde un punto de acceso. Las variables a nivel de módulo, los objetos de configuración compartidos y los campos públicos son los candidatos habituales.
- **Cuando necesitas averiguar quién cambia un valor.** Un setter es un solo lugar para registrar, rastrear o detenerse.
- **Cuando quieres validar las escrituras.** Rechaza los valores inválidos en el momento en que se fijan, cerca de la causa.
- **Cuando planificas mover, renombrar o reestructurar los datos.** Encapsula primero, y después cambia la representación detrás de las funciones. Ver [Renombrar variable](../renombrar-variable/) para los renombramientos de ámbito amplio.
- **Como primer paso hacia Encapsular registro o Encapsular colección.** Toma el control de la referencia antes de controlar el contenido.
- **Cuando desenredas estado global para las pruebas.** Un setter les da a las pruebas una forma controlada de instalar un valor conocido y restaurar el antiguo después.

## Cuándo no usarlo

- **Para variables locales en funciones cortas.** Si cada uso está en la misma pantalla, los accesores añaden ceremonia sin proteger nada.
- **Para valores inmutables.** Los llamadores no pueden cambiar un número `const` ni un objeto congelado a fondo, así que la mayor parte de la motivación desaparece. Fowler señala que los datos inmutables necesitan mucho menos encapsulamiento, aunque todavía puede ayudar si esperas moverlos o renombrarlos.
- **Cuando un getter y un setter solo exponen el campo con otro nombre.** Los accesores que reenvían cada lectura y escritura sin verificaciones ni copias son mejor que nada durante una migración, pero por sí solos son un disfraz delgado. El objetivo es mover el comportamiento junto a los datos, no generar código repetitivo. Ver [Eliminar método de asignación](../eliminar-método-de-asignación/) cuando un campo no debería poder escribirse en absoluto.
- **Cuando la corrección real es dejar de compartir los datos.** A veces encapsular una global solo produce un [Singleton](../singleton/). Si cada llamador pudiera recibir el valor como parámetro, pasarlo de forma explícita suele ser más limpio y más fácil de probar.
- **Cuando el acceso está en un camino caliente y el getter copia datos grandes.** Devolver una copia defensiva de un array grande en cada lectura puede ser costoso; mejor congela y comparte, o usa una vista de solo lectura.

## Patrones relacionados

- [Encapsular registro](../encapsular-registro/): reemplaza un registro guardado en una variable encapsulada con una clase que controla sus campos.
- [Encapsular colección](../encapsular-colección/): impide que los llamadores muten una colección compartida exponiendo en su lugar operaciones de añadir y quitar.
- [Datos globales](../datos-globales/): el olor de código que esta refactorización atiende primero.
- [Datos mutables](../datos-mutables/): el olor más amplio de los datos que cambian de formas difíciles de seguir.
- [Renombrar variable](../renombrar-variable/): renombrar una variable muy usada es mucho más seguro en cuanto está encapsulada.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): quita el setter cuando un valor debería quedar fijo después de la construcción.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio de diseño detrás de poner los datos detrás de una interfaz.
- [Singleton](../singleton/): un patrón en el que a menudo se convierten las globales encapsuladas, para bien o para mal.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Encapsulate Variable, y el capítulo 3 habla de los olores Global Data y Mutable Data. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Encapsulate Variable», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/encapsulateVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Las entradas «Encapsulate Field» y «Self Encapsulate Field».
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. La formulación original del ocultamiento de información. <https://doi.org/10.1145/361598.361623>
- William Wulf y Mary Shaw, «Global Variable Considered Harmful», *ACM SIGPLAN Notices*, 1973. Un argumento pionero en contra de las variables compartidas sin restricciones.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla del estado, los accesores y de cuándo son apropiados los setters.
- MDN Web Docs, «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- Documentación de TypeScript, «Classes», que cubre `readonly`, `private`, los campos privados con `#` y los accesores `get` y `set`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Global variable». <https://en.wikipedia.org/wiki/Global_variable>
