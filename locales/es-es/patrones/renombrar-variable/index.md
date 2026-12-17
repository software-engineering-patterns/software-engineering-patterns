---
title: Renombrar variable
slug: renombrar-variable
category: refactorings
kind: refactoring
summary: Dale a una variable un nombre que diga qué guarda y para qué, y actualiza cada referencia, para que quienes leen entiendan el código sin descifrarlo.
aliases:
  - Rename Variable
tags:
  - refactoring
  - naming
  - readability
  - variables
related:
  - cambiar-declaración-de-función
  - renombrar-campo
  - encapsular-variable
  - nombre-misterioso
  - extraer-variable
  - dividir-variable
  - lenguaje-ubicuo
---
# Renombrar variable

## Resumen

Renombrar variable cambia el nombre de una variable por uno que describa mejor lo que guarda, y actualiza cada referencia para que coincida. Es la refactorización más frecuente en muchos códigos y una de las más seguras, porque para una variable local todo el cambio es visible en una pantalla. Para variables con un ámbito más amplio, como el estado a nivel de módulo o las constantes exportadas, necesita un poco más de cuidado, y el camino seguro normalmente pasa primero por [Encapsular variable](../encapsular-variable/). El renombramiento de funciones y el de campos de registros tienen sus propias entradas: [Cambiar declaración de función](../cambiar-declaración-de-función/) y [Renombrar campo](../renombrar-campo/).

## Motivación

Los nombres son la forma principal en que el código se explica a sí mismo. Quien se encuentra con `d`, `tmp`, `list2` o `data` tiene que inferir el significado a partir de cómo se usa la variable, y tiene que rehacer ese trabajo cada vez. Quien se encuentra con `remainingSeats` o `gracePeriodEnd` no. Fowler pone el [Nombre misterioso](../nombre-misterioso/) como el primer olor en la segunda edición de *Refactoring*, y la conocida ocurrencia de Phil Karlton de que nombrar las cosas es uno de los dos problemas difíciles de la computación se cita tanto porque todo el mundo la reconoce.

Rara vez aciertas con un nombre a la primera. Mientras escribes código, nombras las cosas por lo que sabes en ese momento, que normalmente es la mecánica (`result`, `items`, `value`). Después entiendes mejor el dominio, o el papel de la variable cambia, y el nombre antiguo empieza a mentir. Renombrar es como el código se pone a la altura de tu comprensión. Arlo Belshee describe el nombrado como un proceso justo por esta razón: empieza con un marcador honesto, y después mejóralo conforme aprendes.

Qué hace bueno el nombre de una variable depende del ámbito y del uso:

- **El ámbito fija la longitud.** Un índice de bucle usado en dos líneas puede ser `i`. Un parámetro de lambda en `orders.map((o) => o.id)` puede ser `o`. Una variable que se lee cincuenta líneas después, o que se exporta desde un módulo, necesita un nombre descriptivo completo. Cuanto más amplio el ámbito, más tiene que cargar el nombre.
- **Di lo que significa, no lo que es.** `orderList` repite el tipo; `unshippedOrders` dice qué pedidos. TypeScript ya registra los tipos, así que codificarlos en los nombres (el hábito conocido como [notación húngara](https://en.wikipedia.org/wiki/Hungarian_notation)) sobre todo añade ruido.
- **Incluye las unidades.** `timeout` invita a bugs que `timeoutMs` previene. El dinero en unidades menores merece `amountCents`, no `amount`.
- **Haz que los booleanos se lean como hechos.** `isOverdue`, `hasCapacity` y `canRetry` se leen con naturalidad en un `if`. `flag`, `status` o una negación como `notDisabled` no.
- **Usa las palabras del dominio.** Si el equipo de operaciones dice «turno» y el código dice «bloque», cada conversación necesita una traducción. Alinea el código con el [Lenguaje ubicuo](../lenguaje-ubicuo/).

Renombrar también expone problemas. Si no encuentras un nombre honesto para una variable, quizá esté haciendo dos trabajos: se asigna como un total acumulado y después se reutiliza como una cadena con formato. Eso es [Dividir variable](../dividir-variable/), y debería ir primero.

## Mecánica

1. **Si la variable se usa mucho, considera primero [Encapsular variable](../encapsular-variable/).** En cuanto todo el acceso pase por un getter y un setter, renombrar la variable subyacente solo toca esas dos funciones. Los accesores se pueden renombrar después con [Cambiar declaración de función](../cambiar-declaración-de-función/) y su mecánica de migración.
2. **Encuentra todas las referencias y cambia cada una.** Para una variable local o privada del módulo, usa el renombramiento semántico de tu editor (Rename Symbol, F2 en Visual Studio Code), que sigue los ámbitos, ignora los nombres idénticos en ámbitos sin relación y actualiza los imports. Evita buscar y reemplazar texto simple: renombra comentarios, cadenas e identificadores sin relación, y se salta los imports con alias.
3. **Si la variable está publicada**, es decir, otros paquetes o repositorios la importan, no puedes cambiar todas las referencias de una vez. Exporta el nombre nuevo, conserva el nombre antiguo como un alias obsoleto y quita el alias cuando los llamadores hayan migrado.
4. **Si la variable es una constante**, una alternativa fácil al paso 3 es copiarla a una constante nueva con el nombre nuevo, hacer que la antigua apunte a la nueva y migrar las referencias poco a poco.
5. **Prueba.**

Cuídate de dos trampas. Primero, el **sombreado**: renombrar `limit` a `pageSize` dentro de una función que ya ve un `pageSize` externo cambia en silencio a qué variable se resuelven algunas referencias. Las herramientas de renombramiento semántico normalmente advierten de esto, y las ediciones manuales no. Segundo, los **nombres que se escapan a los datos**. Si el nombre de una variable se usa como clave de un objeto mediante propiedades abreviadas (`{ userId }`), un campo de log o un payload serializado, renombrarla cambia la salida. La herramienta de renombramiento de TypeScript gestiona la forma abreviada expandiéndola a `{ userId: accountId }`, lo que preserva el comportamiento, pero un renombramiento manual puede no hacerlo.

## Ejemplo

Esta es una función de un servicio de programación de turnos de un hospital. Encuentra a las enfermeras y los enfermeros que todavía pueden tomar un turno abierto esta semana.

```typescript
interface Nurse {
  id: string;
  name: string;
  certifications: string[];
  scheduledHoursThisWeek: number;
}

interface OpenShift {
  id: string;
  unit: string;
  requiredCertification: string;
  start: Date;
  durationHours: number;
}

const MAX = 48;

export function eligible(list: Nurse[], s: OpenShift): Nurse[] {
  const res: Nurse[] = [];
  for (const n of list) {
    const h = n.scheduledHoursThisWeek + s.durationHours;
    const ok = n.certifications.includes(s.requiredCertification);
    if (ok && h <= MAX) {
      res.push(n);
    }
  }
  return res;
}
```

Al leer esto, tienes que averiguar que `MAX` es un límite de horas semanales, que `h` son las horas proyectadas si la persona toma el turno, y que `ok` significa «tiene la certificación correcta». Nada de eso es difícil, pero todo es trabajo evitable.

**Paso 1: renombra las locales.** Todas tienen como ámbito la función, así que el renombramiento semántico es seguro e instantáneo. Hazlas una a la vez y deja que las pruebas se ejecuten entre cada una.

- `h` pasa a ser `projectedWeeklyHours`: dice qué es el número y sobre qué periodo.
- `ok` pasa a ser `isCertified`: es un booleano, así que se lee como un hecho.
- `res` pasa a ser `eligibleNurses`.
- `n` pasa a ser `nurse`. El cuerpo del bucle es corto, pero `n` es fácil de confundir con un recuento.
- `list` pasa a ser `nurses` y `s` pasa a ser `shift`. Los parámetros son parte de la interfaz de la función, pero renombrarlos no afecta a los llamadores en TypeScript, porque los argumentos son posicionales.

**Paso 2: renombra la constante del módulo.** `MAX` es privada de este módulo, así que el renombramiento semántico actualiza cada referencia. El nombre nuevo incluye la unidad y el periodo.

**Paso 3: renombra la función.** `eligible` se exporta, así que esto es [Cambiar declaración de función](../cambiar-declaración-de-función/) en lugar de Renombrar variable. Todos los llamadores están en este repositorio, así que aplica la mecánica simple.

**Después:**

```typescript
const MAX_WEEKLY_HOURS = 48;

export function nursesEligibleForShift(nurses: Nurse[], shift: OpenShift): Nurse[] {
  const eligibleNurses: Nurse[] = [];
  for (const nurse of nurses) {
    const projectedWeeklyHours = nurse.scheduledHoursThisWeek + shift.durationHours;
    const isCertified = nurse.certifications.includes(shift.requiredCertification);
    if (isCertified && projectedWeeklyHours <= MAX_WEEKLY_HOURS) {
      eligibleNurses.push(nurse);
    }
  }
  return eligibleNurses;
}
```

La lógica no cambió y la condición ahora se lee como la regla que enunciaría una jefa de enfermería. Con nombres claros en su lugar, es fácil ver una limpieza más: el bucle es un filtro, y [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/) lo acortaría. Renombrar a menudo hace obvia la siguiente refactorización.

```typescript
const shift: OpenShift = {
  id: "SH-3307",
  unit: "ICU",
  requiredCertification: "CCRN",
  start: new Date("2026-02-12T19:00:00Z"),
  durationHours: 12,
};

const candidates = nursesEligibleForShift(
  [
    { id: "N-1", name: "Amara Okafor", certifications: ["BLS", "CCRN"], scheduledHoursThisWeek: 36 },
    { id: "N-2", name: "Luis Ortega", certifications: ["BLS"], scheduledHoursThisWeek: 24 },
    { id: "N-3", name: "Mei Tanaka", certifications: ["CCRN"], scheduledHoursThisWeek: 40 },
  ],
  shift,
);
console.log(candidates.map((nurse) => nurse.name)); // ["Amara Okafor"]
```

**Renombrar una constante publicada.** Supón que `MAX` se hubiera exportado desde un paquete compartido que importan varios servicios. Un renombramiento directo los rompería. En su lugar, añade el nombre nuevo y conserva el antiguo como alias obsoleto durante una o dos versiones:

```typescript
export const MAX_WEEKLY_HOURS = 48;

/** @deprecated Use MAX_WEEKLY_HOURS. Will be removed in scheduling-rules 3.0. */
export const MAX = MAX_WEEKLY_HOURS;
```

Los editores tachan los usos de `MAX`, los consumidores migran a su propio ritmo y tú borras el alias en la siguiente versión mayor. Para estado mutable compartido en lugar de una constante, encapsula primero, como se describe en la mecánica.

## Cuándo usarlo

- **Cuando un nombre no dice lo que guarda la variable.** Las letras sueltas fuera de ámbitos diminutos, `data`, `info`, `tmp`, `result` y `value` son los culpables habituales.
- **Cuando un nombre ha pasado a ser incorrecto.** La variable antes guardaba todos los pedidos y ahora guarda solo los no enviados; el nombre tiene que seguirla.
- **Cuando un número no tiene unidad.** Añade `Ms`, `Seconds`, `Cents`, `Bytes` o lo que aplique, antes de que alguien los confunda.
- **Cuando un booleano no se lee como un hecho.** Renombra `flag` o `check` a `isExpired` o `hasPendingRefund`.
- **Cuando el código y el negocio usan palabras distintas para lo mismo.** Renombra hacia el vocabulario del dominio para que las conversaciones y el código se alineen.
- **Cuando acabas de entender qué significa una variable.** Captura esa comprensión en el nombre antes de olvidarla, como un commit pequeño propio.

## Cuándo no usarlo

- **Cuando el ámbito es diminuto y la convención lo cubre.** `i` en un bucle de tres líneas, `x` e `y` para coordenadas, y `err` en un `catch` son claros para cualquiera que lea. Ahí los nombres más largos añaden ruido.
- **Cuando el nombre nuevo solo es distinto, no mejor.** Los renombramientos cuestan atención en la revisión y hacen más difícil seguir el historial. Renombra cuando el nombre nuevo lleve más información o quite una mentira.
- **Cuando la variable está publicada y no tienes ruta de migración.** Los nombres exportados son parte de una interfaz. Usa un alias obsoleto o, para el estado mutable, encapsula primero.
- **Cuando el nombre se usa por reflexión o aparece en los datos.** Las variables cuyos nombres se convierten en claves de objetos, parámetros de consulta, bindings de plantillas o campos serializados necesitan que también se actualicen sus consumidores. Eso se acerca más a [Renombrar campo](../renombrar-campo/), con una migración de datos.
- **Cuando la variable tiene varios trabajos.** Ningún nombre va a ser honesto. Usa primero [Dividir variable](../dividir-variable/), y después nombra cada parte.
- **Cuando te tienta renombrar a mitad de un cambio de comportamiento.** Haz del renombramiento su propio commit para que quienes revisan lo puedan verificar rápido y el cambio de comportamiento siga siendo legible.

## Patrones relacionados

- [Cambiar declaración de función](../cambiar-declaración-de-función/): la misma refactorización para los nombres y parámetros de funciones.
- [Renombrar campo](../renombrar-campo/): renombrar un campo de un registro o una clase, donde el nombre también puede ser parte de datos guardados o transmitidos.
- [Encapsular variable](../encapsular-variable/): hace seguro renombrar una variable muy usada haciendo pasar todo el acceso por dos funciones.
- [Nombre misterioso](../nombre-misterioso/): el olor de código que Renombrar variable corrige con más frecuencia.
- [Extraer variable](../extraer-variable/): introduce una variable nueva y bien nombrada para una expresión en lugar de renombrar una existente.
- [Dividir variable](../dividir-variable/): separa una variable con varios papeles para que cada uno reciba un nombre honesto.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): el vocabulario compartido del dominio que deberían usar los buenos nombres.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Rename Variable; el capítulo 3 abre el catálogo de olores con Mysterious Name. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Rename Variable», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/renameVariable.html>
- Martin Fowler, «TwoHardThings», martinfowler.com. Reúne la cita de Phil Karlton sobre el nombrado y sus variantes. <https://martinfowler.com/bliki/TwoHardThings.html>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 11, «The Power of Variable Names», sobre la longitud de los nombres, el ámbito, los nombres de booleanos y las unidades.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Capítulo 2, «Meaningful Names».
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021. Incluye un capítulo sobre cómo los nombres afectan la comprensión y cómo elegir mejores.
- Arlo Belshee, serie de artículos sobre el nombrado como proceso, publicada en su blog personal desde 2016. Describe cómo mejorar los nombres en pasos pequeños, de lo absurdo a lo honesto y a lo específico del dominio.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La fuente de la idea del lenguaje ubicuo.
- Documentación de Visual Studio Code, «Refactoring», incluido Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Naming convention (programming)». <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
