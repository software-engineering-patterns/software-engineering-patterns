---
title: Argumento bandera
slug: argumento-bandera
category: code-smells
kind: code-smell
summary: Un parámetro booleano (o parecido) cuyo único trabajo es decirle a una función cuál de dos comportamientos hacer, así que la función hace dos cosas y sus llamadas se leen como acertijos.
aliases:
  - Parámetro booleano
  - Trampa booleana
  - Acoplamiento de control
  - Flag Argument
  - Boolean Parameter
  - Boolean Trap
  - Control Coupling
tags:
  - readability
  - api-design
  - refactoring
  - code-quality
related:
  - eliminar-argumento-bandera
  - lista-de-parámetros-larga
  - explosión-combinatoria
  - complejidad-condicional
  - principio-de-responsabilidad-única
  - interruptor-de-funcionalidades
  - introducir-objeto-parámetro
  - reemplazar-condicional-con-polimorfismo
---
# Argumento bandera

## Resumen

Un argumento bandera es un parámetro, normalmente un `boolean`, que un llamador pasa para elegir qué comportamiento hace una función: `sendInvoice(order, true)`, `render(report, false, true)`. Martin Fowler lo describe en su entrada de bliki "FlagArgument" de 2011, y *Clean Code* de Robert C. Martin lo trata como una señal de que una función hace más de una cosa. La llamada no dice qué significa `true`, y un `if` divide el cuerpo de la función en dos funciones que comparten un nombre. La cura habitual es darle a cada comportamiento su propia función, con un nombre claro.

## Síntomas

- Llamadas con literales sueltos `true`, `false` o `null` que no puedes leer sin abrir la función: `createUser(data, true, false)`.
- Parámetros llamados `isX`, `skipY`, `forceZ`, `dryRun`, `silent` o `mode` que se verifican una vez cerca del inicio de la función y luego la dividen en dos caminos.
- Comentarios en las llamadas como `/* sendEmail */ true`, un remedio para una firma ilegible.
- Los llamadores casi siempre pasan un literal, nunca una variable. La elección se conoce cuando se escribe el código, no en tiempo de ejecución.
- Varias banderas en una función, así que el cuerpo prueba combinaciones de ellas y algunas combinaciones no tienen sentido o están prohibidas (`preview: true, sendEmail: true`).
- Un parámetro enum o de cadena (`"full" | "summary"`) usado de la misma forma: el mismo olor, con llamadas un poco mejores.

## Por qué perjudica

**Las llamadas se vuelven ilegibles.** `bookAppointment(patient, slot, true)` esconde el hecho más importante de la llamada. Quienes revisan tienen que saltar a la definición para saber que `true` significa "es una emergencia, sáltate el depósito y llama al médico de guardia". Intercambia dos booleanos por error y el compilador queda feliz, porque los dos son booleanos. A esto a veces se le llama la "trampa booleana".

**La función hace dos cosas.** Una bandera es un anuncio de que la función tiene dos trabajos. Cada trabajo tiene sus propias precondiciones, efectos secundarios y pruebas, pero comparten un nombre, una firma y un cuerpo. Los cambios en un camino ponen en riesgo al otro, y el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) se rompe a la escala más pequeña.

**La API esconde lo que es posible.** Quien hojea los exports de un módulo ve `bookAppointment` y nada que mencione emergencias. Las funciones explícitas (`bookRoutineAppointment`, `bookEmergencyAppointment`) documentan las operaciones que soporta el módulo.

**Las banderas se multiplican.** En cuanto existe una bandera, la siguiente variación es más fácil de agregar como una segunda bandera. Tres booleanos dan ocho combinaciones, la mayoría de las cuales nadie ha probado. Así es como un argumento bandera crece hasta volverse [Explosión combinatoria](../explosión-combinatoria/) y [Complejidad condicional](../complejidad-condicional/).

**Las pruebas se vuelven más difíciles.** Cada bandera duplica los caminos a través de la función, y cada prueba tiene que fijar banderas que no tienen que ver con lo que verifica.

**Acopla al llamador con los detalles internos del llamado.** El diseño estructurado llama [acoplamiento de control](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) a un parámetro que dirige lo que hace otro módulo. El llamador tiene que saber que la función tiene dos caminos internos y qué valor selecciona cuál. Cuando el autor de la función después divide, renombra o reordena los caminos, cada llamador se ve afectado, aunque a ninguno le importe la implementación. Una operación con un nombre explícito, en cambio, solo promete un resultado.

## Causas

- **Reutilizar mediante un parámetro.** Un segundo comportamiento se parece en un 80 por ciento al primero, así que agregarle una bandera a la función existente parece más barato que escribir una nueva.
- **Miedo a cambiar las llamadas.** Un parámetro opcional nuevo con un valor predeterminado hace que los llamadores existentes sigan compilando.
- **Pensar en la implementación, no en las operaciones.** El desarrollador ve "el mismo código con un `if`" en lugar de "dos cosas distintas que hace el negocio".
- **Pasar una decisión hacia abajo por una cadena de llamadas.** Un manejador de nivel superior conoce el modo y lo pasa como booleano a través de cuatro capas, en lugar de elegir una vez la operación correcta.
- **Firmas generadas o impuestas por un framework.** Algunas formas de callbacks y manejadores obligan a pasar un booleano, y la costumbre se extiende a código que sí tiene opción.
- **Hábitos del lenguaje.** En los lenguajes sin argumentos con nombre, los booleanos posicionales son la forma predeterminada de expresar opciones.

## Ejemplo

Un servicio de agendamiento de una clínica reserva citas. Las emergencias se saltan el depósito, pasan al frente de la fila y le avisan al médico de guardia. Alguien agregó una bandera.

```typescript
interface Patient { id: string; name: string; cardOnFile: string | null }
interface Slot { id: string; doctorId: string; startsAt: Date }
interface Appointment { id: string; patientId: string; slotId: string; priority: "routine" | "urgent" }

declare const payments: { holdDeposit(cardToken: string, amountCents: number): Promise<string> };
declare const pager: { page(doctorId: string, message: string): Promise<void> };
declare const appointments: { insert(a: Omit<Appointment, "id">): Promise<Appointment> };

declare const patient: Patient;
declare const slot: Slot;

const DEPOSIT_CENTS = 2500;

export async function bookAppointment(
  patient: Patient,
  slot: Slot,
  emergency: boolean,
  notify = true,
): Promise<Appointment> {
  if (!emergency) {
    if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
    await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  }
  const appointment = await appointments.insert({
    patientId: patient.id,
    slotId: slot.id,
    priority: emergency ? "urgent" : "routine",
  });
  if (emergency && notify) {
    await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  }
  return appointment;
}

// Call sites elsewhere in the codebase
await bookAppointment(patient, slot, false);
await bookAppointment(patient, slot, true);
await bookAppointment(patient, slot, true, false); // what does this one do?
await bookAppointment(patient, slot, false, false); // notify is ignored here
```

Las dos últimas llamadas muestran el problema. La cuarta pasa un valor `notify` que la función ignora en las reservas de rutina, así que la combinación no tiene sentido. La tercera reserva en silencio una emergencia sin avisarle a nadie; resulta ser un script de importación de datos, y nadie que lea la llamada lo puede saber. La versión refactorizada le da a cada operación su propio nombre y mantiene privado el paso compartido:

```typescript
async function insertAppointment(
  patient: Patient,
  slot: Slot,
  priority: Appointment["priority"],
): Promise<Appointment> {
  return appointments.insert({ patientId: patient.id, slotId: slot.id, priority });
}

export async function bookRoutineAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
  await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  return insertAppointment(patient, slot, "routine");
}

export async function bookEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  const appointment = await insertAppointment(patient, slot, "urgent");
  await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  return appointment;
}

/** For migrations only: records historical emergency visits without paging anyone. */
export async function importEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  return insertAppointment(patient, slot, "urgent");
}

// Call sites now say what they do
await bookRoutineAppointment(patient, slot);
await bookEmergencyAppointment(patient, slot);
await importEmergencyAppointment(patient, slot);
```

La combinación sin sentido desapareció porque no hay ninguna función para ella. Cada función tiene ahora una suite de pruebas corta y honesta: las reservas de rutina necesitan una tarjeta y retienen un depósito, las reservas de emergencia le avisan al médico, y ninguna suite tiene que mencionar los asuntos de la otra. El camino de importación, antes disfrazado de `true, false`, ahora es una operación con nombre y un comentario que dice para quién es, y alguien que revisa puede preguntar si siquiera debería existir.

A veces el booleano de verdad es un dato, no una elección de operación. Un formulario web envía `isEmergency` desde una casilla, y el manejador tiene que ramificarse según ese valor en algún lugar. Eso está bien: ramifica una vez en el borde y llama a la función explícita.

```typescript
export async function handleBookingRequest(body: { patientId: string; slotId: string; isEmergency: boolean }) {
  const [patient, slot] = await Promise.all([loadPatient(body.patientId), loadSlot(body.slotId)]);
  return body.isEmergency
    ? bookEmergencyAppointment(patient, slot)
    : bookRoutineAppointment(patient, slot);
}

declare function loadPatient(id: string): Promise<Patient>;
declare function loadSlot(id: string): Promise<Slot>;
```

Fowler hace esta distinción en su entrada de bliki: el olor es una bandera que el llamador fija como literal para elegir comportamiento. Un booleano que llega desde los datos, y se decide en tiempo de ejecución, se puede pasar razonablemente como valor, aunque ramificar temprano, como arriba, sigue leyéndose mejor.

## Refactorizaciones que ayudan

- [Eliminar argumento bandera](../eliminar-argumento-bandera/): la cura directa. Crea una función explícita para cada valor de la bandera, mueve cada llamada a la función correspondiente y luego borra la bandera.
- [Extraer función](../extraer-función/): saca los pasos compartidos a un auxiliar privado para que las funciones explícitas se mantengan pequeñas.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cuando la bandera selecciona una familia de comportamientos que se repite en muchas funciones, la bandera en realidad es un tipo, y los objetos que conocen su propio comportamiento quitan la ramificación en todos lados.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): cuando quedan varias opciones de verdad independientes (formato, paginación, configuración regional), un objeto de opciones con campos con nombre al menos hace legibles las llamadas: `exportReport(report, { includeCharts: true })`.
- [Parametrizar función](../parametrizar-función/) es la dirección inversa: fusiona funciones que difieren solo en un valor. Úsala cuando la diferencia sea un dato (un porcentaje, un límite), no un comportamiento.

## Cuándo usarlo

Un parámetro booleano o de modo es una elección razonable cuando:

- **El valor de verdad llega desde los datos** en tiempo de ejecución (la casilla de una persona usuaria, una preferencia guardada) y el comportamiento de la función varía solo en un detalle pequeño, como `setVisible(visible)` o `toggleItem(id, checked)`.
- **Es un setter de una propiedad booleana.** `setEnabled(enabled: boolean)` es más claro que `enable()` más `disable()` cuando los llamadores siempre tienen un valor a la mano.
- **Es un campo con nombre en un objeto de opciones** de una utilidad de bajo nivel, como `fs.mkdir(path, { recursive: true })`. Los campos con nombre quitan el problema de legibilidad, aunque no el de los dos comportamientos.
- **La API pública está congelada** y no puedes agregar funciones sin una versión mayor. Conserva la bandera, agrega envoltorios explícitos y marca la bandera como obsoleta después.

## Cuándo no usarlo

Quita la bandera cuando:

- Los llamadores la pasan como un literal `true` o `false`. La decisión se toma en la llamada, así que dale un nombre ahí.
- Los dos caminos tienen precondiciones, efectos secundarios o permisos distintos, como con las reservas de rutina y las de emergencia.
- Hay dos o más banderas en una función, o algunas combinaciones son inválidas.
- Una bandera se pasa a través de varias capas solo para llegar al único lugar que la verifica.
- Las pruebas de un camino tienen que fijar la bandera en un valor irrelevante para ejercitar el otro.

## Patrones relacionados

- [Eliminar argumento bandera](../eliminar-argumento-bandera/): la refactorización que cura este olor.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): las banderas son una razón común por la que crecen las listas de parámetros, y son los parámetros más difíciles de leer.
- [Explosión combinatoria](../explosión-combinatoria/): en lo que se convierten varias banderas en una función, con un camino para cada combinación.
- [Complejidad condicional](../complejidad-condicional/): la ramificación dentro de una función con banderas.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): un argumento bandera es una función que admite que tiene dos responsabilidades.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): una cosa distinta con un nombre parecido. Un interruptor es un switch de configuración en tiempo de ejecución para lanzar funcionalidades; un argumento bandera es un parámetro en la firma de una función. Sin embargo, un interruptor que se lee en lo profundo de una función y se pasa de un lado a otro como booleano puede producir argumentos bandera.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cuando la bandera en realidad es un código de tipo.

## Referencias y lecturas adicionales

- Martin Fowler, "FlagArgument", martinfowler.com, 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3, "Functions", habla de los argumentos bandera.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe Remove Flag Argument. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. Cubre el diseño de rutinas y el uso de parámetros.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Recomienda tipos enum de dos elementos en lugar de parámetros booleanos.
- Wikipedia, "Named parameter". <https://en.wikipedia.org/wiki/Named_parameter>
- Wikipedia, "Coupling (computer programming)", que describe el acoplamiento de control. <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
