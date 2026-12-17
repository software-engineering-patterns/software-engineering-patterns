---
title: Prueba de caracterización
slug: prueba-de-caracterización
category: testing
kind: pattern
summary: Una prueba que registra lo que hace hoy el código existente, esté bien o mal, para que puedas cambiar el código y notar cualquier comportamiento que no quisiste cambiar.
aliases:
  - Prueba de golden master
  - Prueba de fijación
  - Characterization Test
  - Golden Master Test
  - Pinning Test
tags:
  - legacy-code
  - regression-testing
  - refactoring
  - unit-testing
related:
  - costura
  - pruebas-de-aprobación
  - método-brote
  - método-envolvente
  - prueba-parametrizada
  - pruebas-basadas-en-propiedades
  - pruebas-de-mutación
  - extraer-función
---
# Prueba de caracterización

## Resumen

Una prueba de caracterización describe el comportamiento real de un fragmento de código, no el comportamiento que alguien cree que debería tener. Ejecutas el código, observas lo que devuelve y escribes esa observación como una aserción. Una suite de pruebas así forma una red de seguridad para refactorizar código heredado: si alguna prueba falla después de un cambio, alteraste el comportamiento, y puedes decidir si era tu intención. Michael Feathers nombró la técnica en *Working Effectively with Legacy Code*.

## También conocido como

Prueba de golden master (golden master test), cuando la salida registrada es un artefacto grande como un informe o una página completa generada. Prueba de fijación (pinning test), porque las pruebas fijan el comportamiento en su lugar mientras trabajas.

## Intención

Capturar de forma rápida y precisa el comportamiento actual del código sin pruebas, para que la refactorización y los cambios se puedan verificar contra él, sin tener que saber primero qué se supone que hace el código.

## Problema

Te pidieron refactorizar el cálculo de recargos por pago tardío de un sistema de facturación. La función son 90 líneas de condicionales anidados que se han parcheado durante una década: periodos de gracia, topes, un caso especial para clientes sin fines de lucro, una regla de redondeo que nadie recuerda haber añadido. No hay especificación. La responsable de producto que escribió los requisitos originales se fue hace años. A los clientes se les factura con este código todos los días, así que lo que sea que haga ahora es, en la práctica, el contrato.

Escribir pruebas unitarias convencionales es difícil aquí, porque una prueba convencional afirma lo que el código debería hacer, y nadie lo sabe. Si escribes `expect(lateFee(...)).toBe(1500)` porque 15 dólares «parece correcto», y el código devuelve 1450, ¿cuál es el bug? Intentar responder esa pregunta para cada rama antes de refactorizar llevaría semanas, y la respuesta a menudo depende de una historia de negocio que no puedes recuperar.

Lo que realmente necesitas es más acotado: una forma de saber que, después de tu refactorización, la función sigue comportándose exactamente como lo hace ahora.

## Contexto y fuerzas

- **El comportamiento actual es la especificación de facto.** Las personas usuarias, los sistemas posteriores y los informes dependen de lo que hace el código, incluidas sus rarezas.
- **El comportamiento previsto es desconocido o está en disputa.** Los documentos faltan, están desactualizados o contradicen al código.
- **Refactorizar necesita retroalimentación rápida.** Quieres ejecutar una suite después de cada paso pequeño y saber de inmediato si algo se movió.
- **Van a aparecer bugs.** Explorar el comportamiento saca a la luz rarezas, y cada una te tienta a arreglarla en el momento.
- **La cobertura tiene límites.** Solo puedes caracterizar las entradas que se te ocurren; las ramas sin pruebas siguen desprotegidas.
- **Las pruebas sobreviven a su propósito.** Las aserciones que codifican comportamiento accidental pueden bloquear después cambios legítimos.

## Solución

Usa el código mismo como oráculo. Feathers describe un bucle simple:

1. Mete el código en un arnés de pruebas, usando una [Costura](../costura/) si sus dependencias estorban.
2. Escribe una aserción que sepas que va a fallar, por ejemplo `expect(result).toBe(0)`.
3. Ejecuta la prueba. El mensaje de fallo te dice el valor real.
4. Cambia la aserción para que espere el valor real. Ahora la prueba pasa y describe el comportamiento actual.
5. Repite con entradas elegidas para ejercitar cada rama que planeas tocar.

Después refactoriza en pasos pequeños, ejecutando las pruebas de caracterización después de cada uno. Cualquier fallo significa que el comportamiento cambió.

Elegir las entradas es donde está la habilidad. Lee el código y apunta a los límites (el día en que termina el periodo de gracia, el importe donde entra el tope), los casos especiales (clientes sin fines de lucro, saldos en cero) y los valores justo a cada lado de cada condición. Las herramientas de cobertura ayudan: si una rama que planeas cambiar no la ejecuta ninguna prueba, añade una entrada que la alcance. Las [pruebas de mutación](https://en.wikipedia.org/wiki/Mutation_testing) van más lejos al verificar que tus pruebas de verdad notarían un cambio en esa rama.

Cuando una prueba revele un comportamiento que parece incorrecto, no lo arregles en el mismo paso. Regístralo tal como está, nombra la prueba para que la rareza sea visible, y plantéalo a quien sea dueño de la regla de negocio. Refactorizar y cambiar el comportamiento son actividades separadas; mezclarlas destruye la seguridad que te dan las pruebas.

Los participantes son:

- **Código que se caracteriza**: la función o el módulo heredado.
- **Pruebas de caracterización**: aserciones que registran las salidas observadas para entradas elegidas.
- **Arnés**: la preparación mínima (y las costuras) necesarias para ejecutar el código en una prueba.
- **Refactorización o cambio**: el trabajo que protegen las pruebas.

## Estructura

```mermaid
flowchart LR
    Pick["Pick an input near a branch"] --> Assert["Write a failing assertion"]
    Assert --> Run["Run: read the actual value"]
    Run --> Record["Record actual value as expected"]
    Record --> More{"Branches you will touch still uncovered?"}
    More -->|yes| Pick
    More -->|no| Refactor["Refactor in small steps, rerunning tests"]
    Refactor --> Check{"Any test fails?"}
    Check -->|yes| Decide["Intended change? Update test. Accident? Revert."]
    Check -->|no| Refactor
```

El bucle tiene dos fases. En la primera, aprendes y registras el comportamiento. En la segunda, cambias el código y usas el registro como alarma. Una prueba que falla en la segunda fase es una pregunta, no un veredicto: ¿querías cambiar esto?

## Ejemplo

La función heredada, tal como se encontró. Sus reglas no son obvias al leerla.

```typescript
// late-fee.ts (legacy)
export interface Invoice {
  amountDueCents: number;
  daysOverdue: number;
  customerType: "business" | "consumer" | "nonprofit";
  priorLateInvoices: number;
}

export function lateFeeCents(inv: Invoice): number {
  if (inv.daysOverdue <= 10) return 0;
  let fee = inv.amountDueCents * 0.015;
  if (inv.daysOverdue > 30) fee = fee * 2;
  if (inv.priorLateInvoices >= 3) fee += 2500;
  if (inv.customerType === "nonprofit") {
    if (inv.daysOverdue < 60) return 0;
    fee = fee / 2;
  }
  if (fee > 20000) fee = 20000;
  if (inv.customerType === "consumer" && fee < 500) fee = 500;
  return Math.round(fee);
}
```

Empiezas con una expectativa provisional de cero para cada caso, ejecutas la suite y lees los fallos. Vitest informa, por ejemplo, de `expected 1500 to be +0`, así que pegas 1500. Después de unas cuantas rondas, la tabla describe el comportamiento real de la función, límites incluidos.

```typescript
// late-fee.characterization.test.ts
import { describe, it, expect } from "vitest";
import { lateFeeCents, type Invoice } from "./late-fee.js";

const base: Invoice = { amountDueCents: 100_000, daysOverdue: 15, customerType: "business", priorLateInvoices: 0 };

describe("lateFeeCents (characterization: records current behavior, not intended behavior)", () => {
  it.each<[string, Partial<Invoice>, number]>([
    ["no fee within 10-day grace period", { daysOverdue: 10 }, 0],
    ["1.5% from day 11", { daysOverdue: 11 }, 1_500],
    ["still single rate at exactly 30 days", { daysOverdue: 30 }, 1_500],
    ["double rate from day 31", { daysOverdue: 31 }, 3_000],
    ["flat 25.00 surcharge for repeat offenders", { priorLateInvoices: 3 }, 4_000],
    ["cap at 200.00", { amountDueCents: 2_000_000, daysOverdue: 45 }, 20_000],
    ["consumer minimum of 5.00", { customerType: "consumer", amountDueCents: 10_000 }, 500],
    ["nonprofit pays nothing before day 60", { customerType: "nonprofit", daysOverdue: 59 }, 0],
    ["nonprofit pays half the doubled rate from day 60", { customerType: "nonprofit", daysOverdue: 60 }, 1_500],
    // Oddity: the surcharge is halved for nonprofits too. Raised with billing; kept as-is for now.
    ["nonprofit repeat surcharge is halved", { customerType: "nonprofit", daysOverdue: 60, priorLateInvoices: 3 }, 2_750],
    // Oddity: the fee is computed in fractional cents and rounded only at the end.
    ["fractional cents are rounded at the end", { amountDueCents: 1_033, daysOverdue: 11 }, 15],
  ])("%s", (_label, overrides, expected) => {
    expect(lateFeeCents({ ...base, ...overrides })).toBe(expected);
  });
});
```

La suite ahora fija once comportamientos, dos de ellos marcados como cuestionables. Con ella en verde puedes reestructurar la función, quizá en una cadena de reglas pequeñas, con la confianza de que cualquier cambio en la salida hará fallar una prueba. Fíjate en lo que las pruebas no afirman: no dicen nada sobre si un recargo a una organización sin fines de lucro debería reducirse a la mitad. Esa conversación ocurre por separado, y si facturación decide cambiar la regla, actualizas la única prueba que la registra, en un commit que lo diga.

Las etiquetas importan. «characterization» en el nombre del archivo y en el bloque describe le dice a la siguiente persona que desarrolle que estas expectativas son observaciones, así que una prueba que falla significa «el comportamiento cambió», no necesariamente «rompiste un requisito».

## Cuándo usarlo

- Necesitas refactorizar o cambiar código que no tiene pruebas, y nadie puede decirte exactamente qué debería hacer.
- Las personas usuarias u otros sistemas dependen de la salida actual del código, así que conservarla es lo predeterminado y seguro.
- Quieres entender un módulo desconocido; escribir pruebas de caracterización es una forma eficaz de aprenderlo.
- Estás a punto de reemplazar una implementación (una reescritura, un cambio de biblioteca, una migración a otro lenguaje) y necesitas verificar que la nueva coincida con la antigua.
- Antes de un cambio con [Método brote](../método-brote/) o [Método envolvente](../método-envolvente/), cuando también piensas ordenar el anfitrión.

## Cuándo no usarlo

- Para código nuevo. Escribe pruebas que expresen el comportamiento previsto, idealmente primero, como en el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/).
- Cuando los requisitos se conocen y se sabe que el código está mal. Escribe pruebas para el comportamiento correcto y arregla el código.
- Como reemplazo permanente de las pruebas de especificación. Una vez que entiendas el módulo, reescribe las pruebas de caracterización importantes como pruebas que declaren la intención, y borra las que fijan detalles accidentales.
- Cuando la salida es enorme y textual (informes, documentos, respuestas de API). Las herramientas de [Pruebas de aprobación](../pruebas-de-aprobación/) las registran y comparan con más eficacia que las aserciones escritas a mano.
- Cuando el espacio de entradas es vasto y te importan las reglas generales más que los ejemplos específicos. Las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) pueden encontrar más.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rápidas de escribir: el código da los valores esperados | Codifican los bugs como comportamiento esperado |
| No necesitan especificación ni una persona experta en el dominio | Protegen solo las entradas que elegiste; las ramas sin explorar quedan sin resguardo |
| Hacen la refactorización segura e incremental | Pueden fijar detalles incidentales (formato, orden) y hacer ruidosos los cambios legítimos |
| Te enseñan cómo se comporta de verdad el código | Fáciles de confundir después con requisitos a menos que estén bien etiquetadas |
| Sacan a la luz rarezas que vale la pena plantear al negocio | Requieren un arnés de pruebas, que a su vez puede necesitar costuras |

La tensión central está entre conservar el comportamiento y avalarlo. Las pruebas de caracterización son neutrales a propósito: dicen «esto es lo que pasa», nunca «esto es lo correcto». Esa neutralidad es lo que las hace seguras para refactorizar, y también es su principal riesgo, porque alguien que las lea en el futuro puede tratar los bugs registrados como reglas. Mantén visible la etiqueta, anota las rarezas conforme las encuentres, y planifica convertir las pruebas importantes en pruebas que revelen la intención una vez que se entienda el código.

## Notas de implementación

- **Empieza a propósito con una aserción que falla.** Evita la tentación de adivinar, y el mensaje de fallo te da el valor exacto, incluidas las sorpresas del punto flotante.
- **Usa una tabla.** La sintaxis de la [Prueba parametrizada](../prueba-parametrizada/) (`it.each`) mantiene legibles docenas de casos y hace fácil detectar los vacíos.
- **Apunta al código que vas a cambiar.** No necesitas caracterizar todo el módulo, solo los caminos que toca tu cambio. Feathers llama a esto pruebas dirigidas.
- **Controla el no determinismo.** Fija el reloj, siembra los números aleatorios y ordena las colecciones sin orden antes de afirmar, o las pruebas van a parpadear.
- **Para salidas grandes, compara contra un maestro guardado.** Registrar un informe completo y compararlo es la variante del «golden master»; las herramientas de pruebas de aprobación la automatizan.
- **Verifica que las pruebas puedan fallar.** Rompe temporalmente una rama, o ejecuta una herramienta de pruebas de mutación, para confirmar que la suite lo nota.
- **Haz commit de las pruebas antes de la refactorización.** Un commit separado deja claro en la revisión qué cambios fueron observaciones y cuáles fueron ediciones.

## Usos conocidos

- El libro de Feathers hizo de las pruebas de caracterización una técnica estándar para el código heredado; el artículo «Characterization test» de Wikipedia sigue su definición.
- El kata de refactorización Gilded Rose suele abordarse escribiendo primero pruebas de caracterización o de aprobación y después refactorizando.
- TextTest, una herramienta de código abierto, está construida alrededor de comparar la salida de texto y los logs de un programa contra versiones aceptadas previamente, un enfoque de golden master automatizado.

## Patrones relacionados

- [Pruebas de aprobación](../pruebas-de-aprobación/): herramientas que registran las salidas como archivos aprobados y muestran las diferencias, una forma mecanizada de caracterización para salidas grandes.
- [Costura](../costura/): necesaria para meter el código heredado en un arnés antes de poder caracterizarlo.
- [Método brote](../método-brote/) y [Método envolvente](../método-envolvente/): añaden comportamiento sin caracterización; combínalos con ella cuando también refactorices el anfitrión.
- [Prueba parametrizada](../prueba-parametrizada/): la forma habitual de una tabla de casos caracterizados.
- [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/): verifican reglas generales sobre entradas generadas en lugar de registrar salidas específicas; comparar la implementación antigua con la nueva es en sí una propiedad.
- [Pruebas de mutación](../pruebas-de-mutación/): miden si tus pruebas de caracterización detectarían un cambio.
- [Extraer función](../extraer-función/): una primera refactorización típica una vez que las pruebas están en su lugar.

## Referencias y lecturas adicionales

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Capítulo 13, «I Need to Make a Change, but I Don't Know What Tests to Write». <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Wikipedia, «Characterization test». <https://en.wikipedia.org/wiki/Characterization_test>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Self Testing Code», martinfowler.com. <https://martinfowler.com/bliki/SelfTestingCode.html>
- Emily Bache, Gilded Rose Refactoring Kata. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest. <https://texttest.org/>
- Wikipedia, «Regression testing». <https://en.wikipedia.org/wiki/Regression_testing>
