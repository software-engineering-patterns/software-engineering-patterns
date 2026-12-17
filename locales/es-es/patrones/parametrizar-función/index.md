---
title: Parametrizar función
slug: parametrizar-función
category: refactorings
kind: refactoring
summary: Fusiona varias funciones que hacen lo mismo con distintos valores literales en una sola función que recibe esos valores como parámetros.
aliases:
  - Parametrizar método
  - Parameterize Function
  - Parameterize Method
tags:
  - refactoring
  - duplication
  - functions
  - api-design
related:
  - código-duplicado
  - eliminar-argumento-bandera
  - cambiar-declaración-de-función
  - introducir-objeto-parámetro
  - reemplazar-parámetro-con-consulta
  - no-te-repitas
  - regla-de-tres
  - reemplazar-literal-mágico
---
# Parametrizar función

## Resumen

Parametrizar función detecta dos o más funciones cuya lógica es la misma excepto por algunos valores literales, como `tenPercentRaise` y `fivePercentRaise`, y las reemplaza con una función que recibe los valores que difieren como [parámetros](https://en.wikipedia.org/wiki/Parameter_(computer_programming)). La duplicación desaparece, y la función nueva normalmente gestiona casos para los que nadie había escrito todavía una copia. Martin Fowler la presenta en el capítulo «Refactoring APIs» de la segunda edición de *Refactoring*; en la primera edición era Parameterize Method (parametrizar método).

## Motivación

Copiar, pegar y ajustar un número es la forma más rápida de añadir una funcionalidad, y deja rastro. Obtienes `freeTierUsage`, `standardTierUsage` y `volumeTierUsage`, cada una de quince líneas, que difieren en dos constantes. Cada una es fácil de leer, pero juntas son [Código duplicado](../código-duplicado/). Una corrección de bug en una (digamos, un error por uno en el límite) se tiene que repetir en las tres, y normalmente no se hace.

Parametrizar convierte los literales que varían en entradas:

- **La lógica existe una sola vez.** Corrige el bug del límite una vez, pruébalo una vez.
- **La variación se hace visible.** Los llamadores dicen `usageInBand(calls, 10_000, 100_000)`, así que los números que importan están en la llamada en lugar de enterrados en tres cuerpos de funciones.
- **Los casos nuevos salen gratis.** Cuando producto añada un nivel «enterprise», no hace falta ninguna función nueva.
- **La función se hace más general y más útil.** Fowler señala que esta generalidad es lo que te deja aplicar la función en otros sitios.

La distinción clave es qué carga el parámetro. Parametrizar función es para datos: números, cadenas, fechas, umbrales. Si el «parámetro» que te tienta añadir es un booleano o un enum que elige entre distintos bloques de lógica, eso es un indicador, y empeora la función. Ese caso es trabajo de [Eliminar argumento bandera](../eliminar-argumento-bandera/), que va en la dirección opuesta y parte una función. La prueba es si el cuerpo se ramificaría según el parámetro nuevo. Si el cuerpo lo usa como valor en el mismo cálculo, parametriza. Si el cuerpo dice `if (mode === ...)`, no lo hagas.

## Mecánica

Los pasos de Fowler, con pruebas después de cada uno.

1. **Elige una de las funciones parecidas.** Escoge la que tenga la forma más general, o simplemente la primera.
2. **Añade parámetros para los literales que varían**, usando [Cambiar declaración de función](../cambiar-declaración-de-función/). Ponle a cada parámetro un nombre que diga lo que significa (`bottom`, `top`, `ratePerCall`), no de dónde vino.
3. **Actualiza cada llamador de esa función** para que pase los valores literales que antes tenía integrados.
4. **Prueba.**
5. **Cambia el cuerpo para que use los parámetros nuevos** en lugar de los literales. Prueba después de cada uno.
6. **Por cada otra función parecida, reemplaza su cuerpo (o a sus llamadores) con una llamada a la función parametrizada**, pasando sus literales. Prueba después de cada una. Si un caso no encaja del todo, ajusta la función parametrizada para que gestione los dos, y después continúa.
7. **Integra las funciones antiguas** con [Integrar función](../integrar-función/) en cuanto sean solo envoltorios delgados, a menos que sus nombres todavía carguen un significado útil del dominio.

El paso 6 a menudo revela que las funciones «parecidas» gestionan los límites de forma distinta: una usa `<`, otra `<=`. Decide qué comportamiento es el correcto, lo que es una decisión de producto tanto como de código, y tómala a propósito.

## Ejemplo

**Antes.** Un producto de API basado en uso cobra en tres niveles: las primeras 10 000 llamadas al mes son gratis, las llamadas de la 10 001 a la 100 000 cuestan 0,2 céntimos cada una, y todo lo que pase de eso cuesta 0,1 céntimos. El código de facturación tiene una función por nivel.

```typescript
interface MonthlyUsage {
  accountId: string;
  apiCalls: number;
}

function freeTierCalls(usage: MonthlyUsage): number {
  return Math.min(usage.apiCalls, 10_000);
}

function standardTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 10_000 ? Math.min(usage.apiCalls, 100_000) - 10_000 : 0;
}

function volumeTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 100_000 ? usage.apiCalls - 100_000 : 0;
}

export function usageChargeMillicents(usage: MonthlyUsage): number {
  return standardTierCalls(usage) * 200 + volumeTierCalls(usage) * 100;
}
```

Las tres funciones calculan lo mismo, «cuántas llamadas caen entre un límite inferior y uno superior», de tres formas ligeramente distintas. El nivel gratuito no tiene un límite inferior explícito, y el nivel de volumen no tiene límite superior en absoluto.

**Pasos 1 a 5.** Empieza con `standardTierCalls`, que tiene tanto límite inferior como superior, así que es la más general. Añade parámetros y reemplaza los literales.

```typescript
function callsInBand(usage: MonthlyUsage, bottom: number, top: number): number {
  return usage.apiCalls > bottom ? Math.min(usage.apiCalls, top) - bottom : 0;
}
```

**Paso 6.** Reemplaza las otras dos. El nivel gratuito es la banda de 0 a 10 000. El nivel de volumen es la banda de 100 000 a infinito, y `Math.min(x, Infinity)` es `x`, así que la misma función sirve. Fíjate en el nivel gratuito: con `bottom = 0`, una cuenta con cero llamadas obtiene `0` de cualquier forma, así que el comportamiento coincide.

```typescript
const freeCalls = callsInBand(usage, 0, 10_000);
const volumeCalls = callsInBand(usage, 100_000, Number.POSITIVE_INFINITY);
```

**Después.** Con una sola función de banda, los niveles dejan de ser código y pasan a ser datos. Eso hace natural el siguiente paso: describir la lista de precios como una tabla.

```typescript
interface PriceBand {
  name: string;
  bottom: number;
  top: number;
  millicentsPerCall: number;
}

const API_PRICE_BANDS: readonly PriceBand[] = [
  { name: "free", bottom: 0, top: 10_000, millicentsPerCall: 0 },
  { name: "standard", bottom: 10_000, top: 100_000, millicentsPerCall: 200 },
  { name: "volume", bottom: 100_000, top: Number.POSITIVE_INFINITY, millicentsPerCall: 100 },
];

function callsInBand(calls: number, band: PriceBand): number {
  return calls > band.bottom ? Math.min(calls, band.top) - band.bottom : 0;
}

export function usageChargeMillicents(
  usage: MonthlyUsage,
  bands: readonly PriceBand[] = API_PRICE_BANDS,
): number {
  return bands.reduce((sum, band) => sum + callsInBand(usage.apiCalls, band) * band.millicentsPerCall, 0);
}

console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 8_000 })); // 0
console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 150_000 })); // 23000000
```

En ese último paso pasaron dos movimientos más. Los tres parámetros de la banda se convirtieron en un registro `PriceBand`, que es [Introducir objeto parámetro](../introducir-objeto-parámetro/), porque siempre viajan juntos. Y `callsInBand` ahora recibe el recuento de llamadas en lugar de todo el registro de uso, porque nunca necesitó nada más. Cuando ventas negocie una lista de precios a medida para un cliente grande, pasas un array distinto; no hay código nuevo que escribir.

### Un caso más pequeño

La forma de libro de texto es todavía más simple. Dos funciones:

```typescript
function applyStandardLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.015);
}
function applyEnterpriseLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.01);
}
```

se convierten en una:

```typescript
function applyLateFee(invoiceCents: number, monthlyRate: number): number {
  return Math.round(invoiceCents * (1 + monthlyRate));
}

applyLateFee(12_000, 0.015); // 12180
```

Si ahora `0.015` aparece en muchas llamadas, dale un nombre con [Reemplazar literal mágico](../reemplazar-literal-mágico/), o mueve la tasa al contrato para que los llamadores se la pidan.

## Cuándo usarlo

- **Cuando dos o más funciones tienen la misma lógica y solo difieren en valores literales.** Este es el caso central, y cuantas más copias haya, más fuerte es.
- **Cuando estás a punto de escribir la tercera copia.** La [Regla de tres](../regla-de-tres/) es un buen disparador: tolera dos funciones parecidas, parametriza antes de la tercera.
- **Cuando los valores que varían son datos de negocio que van a seguir cambiando.** Las bandas de precios, los umbrales, los límites de reintentos y los porcentajes pertenecen a parámetros o a la configuración, no a nombres de funciones.
- **Cuando una corrección de bug se tuvo que aplicar a varias funciones casi idénticas.** Esa es la prueba de que las copias son la misma lógica.
- **Cuando quieres mover la variación a datos.** Parametrizar normalmente es el paso previo a convertir una familia de funciones en una tabla, como en el ejemplo.

## Cuándo no usarlo

- **Cuando el parámetro elegiría un comportamiento en lugar de aportar un valor.** Un `boolean` o una cadena de modo según la cual se ramifica el cuerpo es un caso de [Argumento bandera](../argumento-bandera/). Conserva funciones separadas, o usa [Eliminar argumento bandera](../eliminar-argumento-bandera/).
- **Cuando la similitud es casualidad.** Dos funciones que hoy comparten una fórmula pero representan reglas de negocio distintas (un cargo por mora y un impuesto sobre ventas) van a divergir. Fusionarlas acopla reglas que deberían cambiar de forma independiente. Esta es la principal mala lectura de [No te repitas](../no-te-repitas/), que trata del conocimiento, no del texto.
- **Cuando las versiones con nombre son más claras en la llamada.** `startOfQuarter(date)` puede leerse mejor que `startOfPeriod(date, 3)`. Puedes parametrizar la implementación y conservar las funciones con nombre como envoltorios delgados y bien nombrados.
- **Cuando la lista de parámetros crece demasiado.** Si unificar las funciones necesita cinco parámetros nuevos, las funciones difieren en más que literales. Estás construyendo un monstruo configurable. Ver [Lista de parámetros larga](../lista-de-parámetros-larga/).
- **Cuando cada llamador calcularía el mismo argumento.** Si el parámetro se puede derivar de algo que la función ya tiene, usa en su lugar [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/) y mantén pequeña la firma.

## Refactorización inversa

La segunda edición de Fowler no incluye una inversa estricta. El movimiento más cercano es [Eliminar argumento bandera](../eliminar-argumento-bandera/), que parte una función en varias explícitas. En la primera edición, su predecesora, Replace Parameter with Explicit Methods, cumplía ese papel de contraparte de Parameterize Method. Úsala cuando un parámetro resultó elegir una lógica distinta en lugar de alimentar la misma lógica, o cuando los llamadores solo pasan dos o tres valores fijos que merecen nombres.

## Patrones relacionados

- [Código duplicado](../código-duplicado/): el olor que quita esta refactorización.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): la dirección opuesta, para los parámetros que eligen un comportamiento en lugar de aportar datos.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): el paso mecánico que se usa para añadir los parámetros nuevos.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): el seguimiento natural cuando los parámetros nuevos viajan juntos.
- [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/): quita un parámetro que la función podría calcular por sí misma.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): nombra los valores literales que ahora pasan los llamadores.
- [No te repitas](../no-te-repitas/): el principio, con su advertencia sobre fusionar duplicación casual.
- [Regla de tres](../regla-de-tres/): una heurística para saber cuándo parametrizar.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Parameterize Function, incluido un ejemplo de cobro por niveles. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Parameterize Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/parameterizeFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999. Las entradas Parameterize Method y Replace Parameter with Explicit Methods.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Muestra cómo quitar la duplicación entre métodos parecidos lleva hacia patrones como Template Method.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. La formulación original de Don't Repeat Yourself como un principio sobre el conocimiento.
- Sandi Metz, «The Wrong Abstraction», sandimetz.com, 2016. Una advertencia muy citada sobre fusionar código que solo se parece. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Wikipedia, «Duplicate code». <https://en.wikipedia.org/wiki/Duplicate_code>
