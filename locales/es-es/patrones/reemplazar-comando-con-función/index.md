---
title: Reemplazar comando con función
slug: reemplazar-comando-con-función
category: refactorings
kind: refactoring
summary: Convierte de vuelta en una función simple un objeto comando que no hace nada más que ejecutar un cálculo, para que los llamadores dejen de pagar por un objeto que nunca necesitaron.
aliases:
  - Replace Command with Function
tags:
  - refactoring
  - functions
  - simplification
  - command
related:
  - reemplazar-función-con-comando
  - comando
  - integrar-función
  - extraer-función
  - elemento-perezoso
  - generalidad-especulativa
  - función-pura
  - clausura
---
# Reemplazar comando con función

## Resumen

Reemplazar comando con función toma un objeto comando, una clase cuyo único trabajo es construirse con algunas entradas y después ejecutarse mediante un método `execute` o `run`, y lo convierte de vuelta en una función ordinaria. Conservas el comportamiento y pierdes la ceremonia: sin constructor, sin campos que hacen las veces de variables locales, sin el «construye y después llama» en dos pasos. Es la inversa de [Reemplazar función con comando](../reemplazar-función-con-comando/), y Martin Fowler la añadió a la segunda edición de *Refactoring* porque los comandos que alguna vez se ganaron su lugar a menudo dejan de hacerlo.

## Motivación

Un objeto comando es una función envuelta en un objeto. El patrón [Comando](../comando/) del libro del Gang of Four le da poderes reales a ese envoltorio: puedes ponerlo en una cola, registrarlo, deshacerlo, pasarlo de un lado a otro antes de decidir ejecutarlo, o montarlo por etapas con métodos setter extra antes de la ejecución. La propia Reemplazar función con comando de Fowler describe un uso adicional, más modesto: cuando una función larga tiene muchas variables locales enredadas, convertir esas locales en campos de un objeto comando hace mucho más fácil partir la función con [Extraer función](../extraer-función/).

Todos esos poderes cuestan algo. Para usar un comando, quien lee tiene que entender una clase, un constructor, un conjunto de campos y una convención de que `execute` se tiene que llamar exactamente una vez después de la construcción. Un llamador escribe `new PayrollCalculator(employee, period).execute()` donde `calculatePay(employee, period)` diría lo mismo. Las pruebas construyen un objeto solo para desecharlo. Herramientas como «buscar todas las referencias» caen en la clase en lugar de en el comportamiento.

Cuando ninguno de los poderes extra del comando está en uso, ese coste no compra nada. Formas típicas de llegar ahí:

- **El enredo se desenredó.** Convertiste una función larga en un comando para poder partirla. Ahora las piezas son métodos privados pequeños y claros que reciben argumentos, y los campos no aportan valor.
- **Las funcionalidades nunca llegaron.** Alguien construyó el comando anticipando deshacer, una cola de trabajos o la [inyección de dependencias](https://en.wikipedia.org/wiki/Dependency_injection) de una estrategia, y nada de eso se conectó nunca. Eso es [Generalidad especulativa](../generalidad-especulativa/).
- **Se coló un hábito de framework.** Los códigos que crecieron alrededor de un bus de comandos, o de lenguajes que no tenían funciones de primera clase, tienden a envolver cada operación en una clase por costumbre. En TypeScript, [las funciones son valores de primera clase](https://en.wikipedia.org/wiki/First-class_function): puedes pasarlas, guardarlas y encerrar estado con una [Clausura](../clausura/) sin inventar una clase.
- **El comando es un [Elemento perezoso](../elemento-perezoso/).** Se llama desde uno o dos lugares, siempre como construir y después ejecutar en la misma línea.

La guía de Fowler es simple: si la función no es demasiado compleja, un comando da más problemas de lo que vale, y deberías convertirlo de vuelta en una función normal. La pregunta que hay que hacer es si algo en el código trata al comando como un objeto, en lugar de como una llamada a función diferida. Si nada lo hace, colápsalo.

## Mecánica

Estos son los pasos que da Fowler, ampliados para TypeScript. Mantén las pruebas en verde después de cada uno.

1. **Aplica [Extraer función](../extraer-función/) a la construcción y a la llamada juntas.** Crea una función que construya el comando e inmediatamente llame a su método execute. Ponle el nombre de lo que calcula el comando. Esta función se convierte en el nuevo punto de entrada público.
2. **Redirige a cada llamador a la función nueva.** Busca cada `new CommandName(` y cada lugar donde se hace referencia a la clase. En TypeScript con `strict` activado, hacer temporalmente no exportada la clase es una forma rápida de dejar que el compilador liste a los rezagados.
3. **Integra los métodos helper que llama el método execute.** Por cada método privado que usa execute (u otro helper), aplica [Integrar función](../integrar-función/) dentro del método execute, o deja un helper como función aparte a nivel de módulo si tiene un buen nombre y de verdad se sostiene solo. De cualquier forma, los métodos del comando deberían dejar de depender de `this`.
4. **Convierte cada campo en una variable local o un parámetro.** Los campos que el constructor asignaba a partir de argumentos se convierten en parámetros del método execute. Los campos que execute calcula se convierten en declaraciones `const` locales, idealmente declaradas donde se asignan por primera vez. Cambia un campo a la vez y ejecuta las pruebas.
5. **Mueve los argumentos del constructor a execute e integra execute en la función envoltorio.** El envoltorio del paso 1 ahora contiene todo el cálculo.
6. **Borra la clase comando.** Ejecuta las pruebas una última vez y haz commit.

Si el paso 4 muestra que un campo lo leen muchos helpers y se asigna en un solo lugar, está bien: pásalo como argumento. Si varios campos se leen en todas partes, considera si el cálculo en realidad sí es un objeto cohesivo; ver la sección «Cuándo no usarlo».

## Ejemplo

Un servicio de nómina tiene un comando que calcula el pago bruto de un empleado durante un periodo de pago. Nació cuando el cálculo era una función de 150 líneas, y alguien usó Reemplazar función con comando para hacerlo manejable. Desde entonces el cálculo se simplificó, pero la clase sigue ahí.

```typescript
interface Employee {
  id: string;
  hourlyRateCents: number;
  isExempt: boolean;
  unionContract: boolean;
}

interface TimeEntry {
  date: string; // ISO date
  hours: number;
}

interface PayPeriod {
  start: string;
  end: string;
  entries: TimeEntry[];
}

const OVERTIME_THRESHOLD_HOURS = 40;
const OVERTIME_MULTIPLIER = 1.5;
const DOUBLE_TIME_AFTER_OVERTIME_HOURS = 12; // union contract rule

export class GrossPayCalculator {
  private totalHours = 0;
  private overtimeHours = 0;

  constructor(
    private readonly employee: Employee,
    private readonly period: PayPeriod,
  ) {}

  execute(): number {
    this.totalHours = this.period.entries.reduce((sum, e) => sum + e.hours, 0);
    this.overtimeHours = this.computeOvertimeHours();
    return this.basePay() + this.overtimePay();
  }

  private computeOvertimeHours(): number {
    if (this.employee.isExempt) return 0;
    return Math.max(0, this.totalHours - OVERTIME_THRESHOLD_HOURS);
  }

  private basePay(): number {
    const regularHours = this.totalHours - this.overtimeHours;
    return Math.round(regularHours * this.employee.hourlyRateCents);
  }

  private overtimePay(): number {
    const doubleTime = this.employee.unionContract &&
      this.overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
    const multiplier = doubleTime ? 2 : OVERTIME_MULTIPLIER;
    return Math.round(this.overtimeHours * this.employee.hourlyRateCents * multiplier);
  }
}

// Usage, in two places in the payroll run
const gross = new GrossPayCalculator(employee, period).execute();
```

Nada pone este comando en una cola, lo registra, lo reintenta ni lo deshace. Cada llamador lo construye y lo ejecuta en la misma línea. Los campos `totalHours` y `overtimeHours` son variables temporales disfrazadas: se asignan en `execute` y los leen los helpers, lo que significa que los helpers solo funcionan si los llamas en el orden correcto. Ese orden escondido es el olor [Campo temporal](../campo-temporal/).

**Paso 1: envuelve la construcción y la llamada.**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  return new GrossPayCalculator(employee, period).execute();
}
```

**Paso 2: redirige a los llamadores.** Las dos llamadas pasan a ser `grossPay(employee, period)`, y la clase pierde su `export`. Ahora el compilador confirma que nada fuera del módulo la toca.

**Pasos 3 y 4: haz que los helpers no dependan de `this`.** En lugar de integrarlo todo, las reglas de horas extra tienen buenos nombres y vale la pena conservarlas como funciones a nivel de módulo. Cada una recibe como parámetros los valores que necesita, y los dos campos mutables se convierten en constantes locales.

```typescript
function overtimeHoursFor(employee: Employee, totalHours: number): number {
  if (employee.isExempt) return 0;
  return Math.max(0, totalHours - OVERTIME_THRESHOLD_HOURS);
}

function overtimeMultiplierFor(employee: Employee, overtimeHours: number): number {
  const doubleTime = employee.unionContract && overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
  return doubleTime ? 2 : OVERTIME_MULTIPLIER;
}
```

**Pasos 5 y 6: integra execute en el envoltorio y borra la clase.**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  const totalHours = period.entries.reduce((sum, e) => sum + e.hours, 0);
  const overtimeHours = overtimeHoursFor(employee, totalHours);
  const regularHours = totalHours - overtimeHours;

  const basePay = Math.round(regularHours * employee.hourlyRateCents);
  const overtimePay = Math.round(
    overtimeHours * employee.hourlyRateCents * overtimeMultiplierFor(employee, overtimeHours),
  );
  return basePay + overtimePay;
}

// Usage
const gross = grossPay(employee, period);

// And it composes like any other function
const payroll = employees.map((e) => ({ id: e.id, grossCents: grossPay(e, periodFor(e)) }));
```

El resultado es más corto, y lo más importante es que el flujo de datos es visible. Puedes ver que `overtimeHours` depende de `totalHours` porque se calcula a partir de él en la línea anterior, y no porque un método asigne un campo antes de que otro lo lea. La función es una [Función pura](../función-pura/), así que las pruebas son de una línea, y `grossPay` encaja directo en `map`, cosa que el comando nunca hizo sin un envoltorio de flecha.

## Cuándo usarlo

- **Cuando cada llamador construye el comando y lo ejecuta de inmediato.** La llamada en dos pasos es la señal más clara de que el objeto es una función disfrazada.
- **Cuando el comando no tiene deshacer, cola, log, reintentos ni ejecución diferida.** No está presente ninguna de las razones del patrón [Comando](../comando/).
- **Cuando la razón original del comando desapareció.** Lo introdujiste para partir una función enredada, y el enredo ya no está; los helpers que quedan pueden recibir parámetros.
- **Cuando los campos en realidad son temporales.** Los campos que se asignan en `execute` y que leen los helpers privados esconden el orden de las operaciones. Las constantes locales lo hacen explícito.
- **Cuando quieres componer el comportamiento o pasarlo de un lado a otro.** Una función puede ir directo a `map`, a un pipeline o a una [Función de orden superior](../función-de-orden-superior/); un comando necesita un envoltorio.
- **Cuando la clase existe solo por un hábito o una convención de framework que ya abandonaste.** Por ejemplo, después de dejar un bus de comandos, las clases gestoras que quedan con un solo método son buenas candidatas.

## Cuándo no usarlo

- **Cuando algo trata al comando como un objeto.** Si los comandos se guardan en una pila de deshacer, se serializan en una cola de trabajos, los reintenta un planificador o se registran como registros de auditoría, la identidad del objeto y los datos de sus campos son lo importante. Conserva la clase.
- **Cuando los llamadores configuran el comando por etapas.** Fowler señala que un comando puede ofrecer métodos extra para fijar opciones antes de la ejecución, lo que conviene a las operaciones con muchos parámetros opcionales. Si los llamadores de verdad lo montan a lo largo de varias sentencias, una función simple necesitaría un objeto de opciones grande o varias variantes. Compáralo con [Introducir objeto parámetro](../introducir-objeto-parámetro/) antes de colapsarlo.
- **Cuando el comando todavía es complejo.** Si execute llama a una docena de helpers que comparten varios valores intermedios, convertir cada campo en un parámetro produce una [Lista de parámetros larga](../lista-de-parámetros-larga/) en cada helper. Termina primero de simplificar, o acepta que por ahora el comando tiene la forma correcta.
- **Cuando el comando es parte de una interfaz publicada.** Los usuarios de una biblioteca o los plugins pueden construirlo, heredar de él o depender de su tipo. Quitarlo es un cambio incompatible que necesita una migración al estilo de [Cambiar declaración de función](../cambiar-declaración-de-función/): añade la función, marca la clase como obsoleta y quítala después.
- **Cuando implementa una interfaz compartida para el polimorfismo.** Si una docena de reglas de precios implementan todas `PricingRule.apply()` y se eligen en tiempo de ejecución, cada una es una [Estrategia](../estrategia/) más que un comando perezoso. Podrías reemplazar cada una con una función de la misma firma, lo que a menudo queda mejor en TypeScript, pero ese es un cambio de diseño más amplio, no esta refactorización.

## Refactorización inversa

[Reemplazar función con comando](../reemplazar-función-con-comando/) va en la otra dirección. Úsala cuando una función es larga y sus variables locales hacen penoso Extraer función, o cuando de verdad necesitas las capacidades del comando: deshacer, ejecución diferida, configuración por etapas o una interfaz uniforme para una cola. Es común aplicar las dos en secuencia: convertir una función en un comando para partirla, y después, en cuanto las piezas son pequeñas y reciben argumentos explícitos, convertir el comando de vuelta en una función. Fowler presenta exactamente este viaje de ida y vuelta como un uso legítimo de la pareja.

## Patrones relacionados

- [Reemplazar función con comando](../reemplazar-función-con-comando/): la inversa; envuelve una función en un objeto cuando necesitas los poderes del objeto.
- [Comando](../comando/): el patrón de diseño cuyos beneficios justifican conservar un comando; si ninguno aplica, esta refactorización lo quita.
- [Integrar función](../integrar-función/): se usa durante la mecánica para integrar los helpers del comando de vuelta en un solo cuerpo.
- [Extraer función](../extraer-función/): se usa en el primer paso para crear el nuevo punto de entrada, y después para nombrar piezas de la función resultante.
- [Elemento perezoso](../elemento-perezoso/): el olor de código que muestra una clase comando que no hace nada.
- [Generalidad especulativa](../generalidad-especulativa/): el olor detrás de los comandos construidos para una flexibilidad que nunca llegó.
- [Campo temporal](../campo-temporal/): los campos que solo guardan valores durante execute son temporales, y aquí pasan a ser locales.
- [Función pura](../función-pura/): el estado final habitual, fácil de probar y de componer.
- [Clausura](../clausura/): la forma nativa de TypeScript de capturar estado para una ejecución diferida sin una clase.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Replace Function with Command y Replace Command with Function como pareja. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Command with Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceCommandWithFunction.html>
- Martin Fowler, «Replace Function with Command», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Command original, con deshacer, colas y logs como sus usos motivadores.
- Peter Norvig, «Design Patterns in Dynamic Languages», 1996. Argumenta que muchos patrones del Gang of Four, Command entre ellos, se hacen más simples o invisibles con funciones de primera clase. <https://norvig.com/design-patterns/>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla de Method Object, el mismo movimiento de «función como objeto», y de cuándo vale la pena.
- Wikipedia, «Command pattern». <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, «Function object». <https://en.wikipedia.org/wiki/Function_object>
