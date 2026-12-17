---
title: Reemplazar código en línea con llamada a función
slug: reemplazar-código-en-línea-con-llamada-a-función
category: refactorings
kind: refactoring
summary: Reemplaza un fragmento de código en línea con una llamada a una función existente que ya hace el mismo trabajo, para que la intención tenga nombre y la lógica viva en un solo lugar.
aliases:
  - Replace Inline Code with Function Call
tags:
  - refactoring
  - duplication
  - readability
  - libraries
related:
  - integrar-función
  - extraer-función
  - sustituir-algoritmo
  - código-duplicado
  - reinventar-la-rueda
  - no-te-repitas
  - programación-de-copiar-y-pegar
  - reemplazar-bucle-con-pipeline
---
# Reemplazar código en línea con llamada a función

## Resumen

Reemplazar código en línea con llamada a función cambia un fragmento de código por una llamada a una función que ya existe y hace lo mismo. La función puede estar en tu propio código (un helper del dominio que alguien escribió el año pasado) o en la [biblioteca estándar](https://en.wikipedia.org/wiki/Standard_library) del lenguaje (`Array.prototype.includes` en lugar de un bucle escrito a mano). El fragmento desaparece, la llamada nombra para qué servía el código, y la lógica ahora tiene un solo hogar. Martin Fowler la añadió en la segunda edición de *Refactoring*; es la hermana discreta de [Extraer función](../extraer-función/), para el caso en que la función que necesitas ya está escrita.

## Motivación

Las funciones empaquetan comportamiento, y un buen nombre de función le dice a quien lee para qué es el código en lugar de cómo funciona. Cuando encuentras código en línea que hace exactamente lo que hace una función existente, la versión en línea es peor en todos los aspectos que importan. Es más larga. Obliga a quien lee a descifrar su propósito. Y es una segunda copia de la lógica, así que el siguiente cambio a la regla (un día festivo nuevo, una zona de servicio nueva, una política de redondeo nueva) se tiene que hacer en dos lugares, y uno de ellos se va a pasar por alto.

El razonamiento de Fowler es que una llamada a función es mejor que código en línea que hace el mismo trabajo, porque el nombre explica el propósito, y porque solo tienes que cambiar la función, no cada copia, cuando su comportamiento tiene que cambiar. Este es el principio [No te repitas](../no-te-repitas/) aplicado a la escala más pequeña.

Las situaciones que producen este tipo de duplicación son conocidas:

- **Alguien no sabía que existía el helper.** En un código grande, una persona desarrolladora escribe un bucle de días hábiles sin darse cuenta de que el módulo de calendario ya exporta uno. La revisión de código y la búsqueda son las formas habituales de descubrirlo.
- **El helper llegó después.** El código en línea se escribió primero; después, alguien extrajo la misma lógica en otro sitio y no volvió a actualizar cada copia.
- **El lenguaje creció.** Los bucles escritos a mano para pertenencia, búsqueda, agrupación, aplanamiento y relleno son anteriores a `includes`, `find`, `Object.groupBy`, `flat` y `padStart`. El código escrito para objetivos más antiguos nunca se actualizó. Esta es la forma a pequeña escala de [Reinventar la rueda](../reinventar-la-rueda/).
- **Copiar y pegar.** Un fragmento se copió de la función en lugar de llamarla, quizá para evitar un import o una dependencia. Esa es la [Programación de copiar y pegar](../programación-de-copiar-y-pegar/), y esta refactorización es su limpieza.

¿En qué difiere de sus vecinas? [Extraer función](../extraer-función/) crea una función nueva a partir de un fragmento; aquí la función ya existe. [Sustituir algoritmo](../sustituir-algoritmo/) reemplaza el cuerpo de una función con un algoritmo distinto; aquí reemplazas un fragmento dentro de otra función con una llamada. Y [Integrar función](../integrar-función/) va en la dirección opuesta, reemplazando una llamada con el cuerpo de la función.

Hay una pregunta que requiere pensar de verdad antes de cada reemplazo: ¿la función existente hace *exactamente* lo mismo? El sentido de una refactorización es que el comportamiento no cambie. Un helper con el nombre correcto todavía puede diferir en un caso límite: un tratamiento distinto de la entrada vacía, de las zonas horarias, del redondeo, de las mayúsculas y minúsculas. La única excepción que Fowler le pone a esta refactorización es la similitud casual, y la prueba es si el código en línea y la función cambiarían juntos. Si un cambio en la regla de la función también debería cambiar el código en línea, son el mismo concepto, y la llamada es correcta. Si el código en línea coincide hoy por casualidad pero representa otra regla, reemplazarlo acopla dos cosas que deberían seguir independientes.

## Mecánica

1. **Encuentra la función existente y confirma lo que hace.** Lee su cuerpo y sus pruebas. Anota cada forma en que su comportamiento podría diferir del código en línea: casos límite, gestión de errores, efectos secundarios, características de rendimiento y orden de los argumentos.
2. **Verifica que los dos representen el mismo concepto.** Pregúntate si un cambio futuro en uno debería cambiar el otro. Si no, detente: la similitud es casualidad.
3. **Reemplaza el código en línea con una llamada a la función.** Adapta los argumentos para que coincidan con los parámetros de la función, y usa su valor de retorno donde el código en línea producía su resultado.
4. **Prueba.** Si el reemplazo cambia el comportamiento en un caso límite, o haces que la llamada gestione ese caso de forma explícita, o tratas la diferencia como un cambio deliberado en un commit aparte.
5. **Busca otras copias.** El mismo fragmento suele aparecer en varios lugares. Reemplázalos uno a la vez, probando después de cada uno.

Los pasos son cortos porque la refactorización es simple. La habilidad está en el paso 1: saber qué está disponible y confirmar que de verdad coincide.

## Ejemplo

Una empresa de servicios para el hogar programa citas con técnicos. El módulo de cotizaciones se escribió al principio de la vida de la empresa; los módulos compartidos `calendar` y `service-area` llegaron después, construidos y probados por otro equipo.

```typescript
// calendar.ts (existing, shared, well tested)
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(date));
}

/** Returns a copy of `from` if it is a business day, otherwise the next business day. */
export function nextBusinessDay(from: Date, holidays: ReadonlySet<string>): Date {
  const date = new Date(from);
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}
```

```typescript
// service-area.ts (existing)
const SERVICE_AREA_ZIPS: ReadonlySet<string> = new Set(["78701", "78702", "78703", "78704", "78705"]);

export function isInServiceArea(zip: string): boolean {
  return SERVICE_AREA_ZIPS.has(zip.trim().slice(0, 5));
}
```

Esta es la función de cotización antes de la refactorización:

```typescript
import { companyHolidays } from "./holidays.js";

const COVERED_ZIPS = ["78701", "78702", "78703", "78704", "78705"];

export interface AppointmentRequest {
  customerId: string;
  zip: string;
  requestedDate: Date;
  services: string[];
}

export interface Quote {
  earliestDate: string;
  services: string[];
}

export function quoteAppointment(request: AppointmentRequest): Quote {
  let covered = false;
  for (const zip of COVERED_ZIPS) {
    if (zip === request.zip) {
      covered = true;
      break;
    }
  }
  if (!covered) throw new Error(`ZIP ${request.zip} is outside our service area`);

  const date = new Date(request.requestedDate);
  while (
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 6 ||
    companyHolidays.has(date.toISOString().slice(0, 10))
  ) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  const unique: string[] = [];
  for (const service of request.services) {
    if (unique.indexOf(service) === -1) unique.push(service);
  }

  return { earliestDate: date.toISOString().slice(0, 10), services: unique };
}
```

Aquí hay cuatro fragmentos que las funciones existentes ya gestionan. Tómalos uno a la vez y prueba después de cada uno.

**El bucle de días hábiles.** Se salta los fines de semana y los días festivos, que es exactamente `nextBusinessDay`. Revisa los detalles: los dos usan UTC, los dos usan la misma clave `YYYY-MM-DD`, los dos devuelven la fecha de inicio cuando ya es día hábil, y los dos leen el mismo conjunto de días festivos. Son el mismo concepto: si la empresa añade una regla de que los técnicos no trabajan el día después de Thanksgiving, los dos deberían cambiar. Reemplázalo.

**El formato de fecha.** `date.toISOString().slice(0, 10)` es `isoDay`. Mismo concepto, mismo comportamiento. Reemplázalo.

**El bucle de eliminación de duplicados.** Conserva la primera aparición de cada servicio en orden. Un `Set` conserva el orden de inserción, así que `[...new Set(request.services)]` produce el mismo array. Reemplázalo.

**El bucle de zona de servicio.** Este es el interesante. `isInServiceArea` claramente es el mismo concepto, pero no es el mismo comportamiento. Recorta los espacios en blanco y acepta códigos ZIP+4 como `"78704-1234"` tomando los primeros cinco caracteres, mientras que el bucle en línea exige una coincidencia exacta. Llamarla aceptaría solicitudes que la función de cotización hoy rechaza. Además, la lista del módulo de cotizaciones duplica la lista del módulo de zona de servicio, y las dos se van a desviar la primera vez que la empresa se expanda.

El movimiento correcto es hacer dos commits. Primero, la refactorización: reemplaza los tres fragmentos que coinciden exactamente. Después, de forma deliberada, cambia a `isInServiceArea` y añade una prueba que muestre que ahora se acepta la entrada ZIP+4. El segundo commit es un cambio de comportamiento, etiquetado como tal y revisado como tal.

```typescript
import { companyHolidays } from "./holidays.js";
import { isoDay, nextBusinessDay } from "./calendar.js";
import { isInServiceArea } from "./service-area.js";

export function quoteAppointment(request: AppointmentRequest): Quote {
  if (!isInServiceArea(request.zip)) {
    throw new Error(`ZIP ${request.zip} is outside our service area`);
  }
  return {
    earliestDate: isoDay(nextBusinessDay(request.requestedDate, companyHolidays)),
    services: [...new Set(request.services)],
  };
}
```

El uso no cambia:

```typescript
const quote = quoteAppointment({
  customerId: "cus_5521",
  zip: "78704-1234",
  requestedDate: new Date("2026-12-26T09:00:00Z"), // a Saturday
  services: ["hvac-inspection", "filter-replacement", "hvac-inspection"],
});
console.log(quote); // { earliestDate: "2026-12-28", services: ["hvac-inspection", "filter-replacement"] }
```

La función se encogió de unas veinticinco líneas a seis, y cada línea ahora dice lo que significa. La lista `COVERED_ZIPS` desapareció, así que la zona de servicio tiene una sola fuente de verdad. Y cuando el equipo de calendario añada la regla del día después de Thanksgiving, las cotizaciones la van a respetar sin que nadie tenga que recordar que este módulo existe.

Un punto menor sobre la eliminación de duplicados: `Array.prototype.includes`, `indexOf` y `Set` no comparan valores exactamente de la misma forma. `indexOf` usa igualdad estricta, mientras que `includes` y `Set` usan SameValueZero, que trata `NaN` como igual a sí mismo. Para un array de cadenas no hay diferencia, pero para números puede haberla. Revisar este tipo de detalle es para lo que sirve el paso 1 de la mecánica.

## Cuándo usarlo

- **Cuando el código en línea duplica una función existente en tu código.** Llama a la función, para que la regla viva en un solo lugar.
- **Cuando el código escrito a mano duplica una función de la biblioteca estándar.** Las verificaciones de pertenencia, la búsqueda, la agrupación, el relleno y el formato de fechas son candidatos comunes.
- **Cuando encuentras el mismo fragmento en varios lugares y uno de ellos ya es una función.** Haz que todas las copias apunten a ella.
- **Cuando un fragmento necesita un comentario para explicarlo y el nombre de una función existente dice lo mismo.** La llamada es el comentario.
- **Cuando estás a punto de cambiar una regla que tiene copias en línea.** Reemplaza primero las copias, para que el cambio ocurra una sola vez.

## Cuándo no usarlo

- **Cuando la función existente hace algo sutilmente distinto.** Una diferencia en los casos límite significa que el reemplazo es un cambio de comportamiento. Hazlo de forma deliberada, en su propio commit, con una prueba, o deja el código en línea.
- **Cuando la similitud es casualidad.** Dos piezas de código que hoy calculan el mismo valor pero representan reglas de negocio distintas deberían seguir separadas, para que cambiar una no cambie la otra en silencio.
- **Cuando la llamada añadiría una dependencia no deseada.** Importar un módulo grande, o un módulo de otra capa o de otro contexto delimitado, para ahorrarte tres líneas puede costar más que la duplicación. Una copia local y pequeña a veces es el mal menor.
- **Cuando la función está en un camino crítico medido y la llamada añade una sobrecarga real.** Es raro, pero si un perfilador muestra que un helper genérico reserva memoria o copia donde el bucle en línea no lo hacía, conserva el código en línea y documenta por qué.
- **Cuando no existe una función adecuada.** Entonces lo que quieres es [Extraer función](../extraer-función/), que primero crea la función.

## Refactorización inversa

[Integrar función](../integrar-función/) es la inversa: reemplaza una llamada con el cuerpo de la función. Úsala cuando el nombre de la función ya no añade nada sobre su cuerpo, o como un paso temporal antes de reorganizar el código. No integres una función compartida solo para personalizar a un llamador; mejor dale a ese llamador su propia función.

## Patrones relacionados

- [Integrar función](../integrar-función/): la inversa, que reemplaza una llamada con el código que ejecuta.
- [Extraer función](../extraer-función/): crea una función nueva a partir de código en línea, para cuando ninguna función existente encaja.
- [Sustituir algoritmo](../sustituir-algoritmo/): reemplaza todo el cuerpo de una función con un mejor algoritmo, en lugar de un fragmento con una llamada.
- [Código duplicado](../código-duplicado/): el olor que quita esta refactorización cuando una de las copias ya es una función.
- [Reinventar la rueda](../reinventar-la-rueda/): el antipatrón detrás de las versiones escritas a mano de funciones de biblioteca.
- [No te repitas](../no-te-repitas/): el principio de que cada pieza de conocimiento debería tener una sola representación autorizada.
- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): una fuente común de copias en línea de funciones existentes.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): se usa a menudo junto con esta, reescribiendo bucles con funciones de colecciones como `filter` y `map`.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Replace Inline Code with Function Call aparece en el capítulo sobre mover características. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Inline Code with Function Call», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceInlineCodeWithFunctionCall.html>
- Martin Fowler, «Changes for the 2nd Edition of Refactoring», martinfowler.com. Lista las refactorizaciones que fueron nuevas en la segunda edición. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, edición de aniversario de 20 años, Addison-Wesley, 2019. El principio DRY y su enfoque en el conocimiento más que en el texto.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Know and use the libraries» defiende las funciones de la biblioteca estándar sobre el código escrito a mano.
- MDN Web Docs, «Array.prototype.includes()». Documenta la comparación SameValueZero mencionada arriba. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes>
- MDN Web Docs, «Set». Documenta la iteración en orden de inserción y la igualdad de valores en los conjuntos. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set>
- Wikipedia, «Don't repeat yourself». <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
