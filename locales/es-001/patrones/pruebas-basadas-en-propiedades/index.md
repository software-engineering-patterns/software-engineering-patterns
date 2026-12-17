---
title: Pruebas basadas en propiedades
slug: pruebas-basadas-en-propiedades
category: testing
kind: pattern
summary: Enuncia reglas generales que tu código siempre debe cumplir, y deja que una herramienta genere cientos de entradas aleatorias para intentar romperlas, reduciendo cualquier falla a un ejemplo mínimo.
aliases:
  - Pruebas generativas
  - Pruebas al estilo QuickCheck
  - Property-Based Testing
  - Generative Testing
  - QuickCheck-style Testing
tags:
  - test-generation
  - test-oracle
  - randomized-testing
  - unit-testing
related:
  - pruebas-de-fuzzing
  - prueba-parametrizada
  - pruebas-de-mutación
  - prueba-de-caracterización
  - pruebas-de-aprobación
  - función-pura
  - diseño-por-contrato
  - desarrollo-guiado-por-pruebas
---
# Pruebas basadas en propiedades

## Resumen

En las pruebas basadas en propiedades, describes una propiedad, una afirmación que debería cumplirse para toda entrada válida ("dividir un monto en pagos nunca pierde un centavo"), y el tipo de entradas que hay que probar. El framework genera muchas entradas aleatorias, verifica la propiedad contra cada una y, cuando una falla, la reduce (shrinking) a la entrada más pequeña que encuentre que siga fallando. Koen Claessen y John Hughes introdujeron el enfoque con QuickCheck para Haskell en 2000; hoy existe para la mayoría de los lenguajes, incluido fast-check para TypeScript.

## También conocido como

Pruebas generativas (generative testing). Pruebas al estilo QuickCheck, por la biblioteca original.

## Intención

Encontrar bugs en casos que no se te ocurrió escribir, probando reglas generales sobre un espacio de entradas grande, variado y generado automáticamente en lugar de unos cuantos ejemplos elegidos a mano.

## Problema

Tu equipo de pagos soporta planes a meses. Un cliente que compra un artículo de 100 dólares puede pagar en 3 partes, así que el código debe dividir 10,000 centavos en 3 montos enteros. Escribes la función obvia y tres pruebas basadas en ejemplos: 10,000 en 2 partes, 9,999 en 3 partes, 100 en 4 partes. Todas pasan. Lo liberas.

Un mes después, finanzas reporta que un puñado de planes tienen un último pago de menos un centavo. El bug aparece solo con ciertas combinaciones de total y número de partes, donde redondear hacia arriba cada pago suma más que el total. Ninguno de tus tres ejemplos dio con esa combinación, porque elegiste ejemplos que ya entendías. Las pruebas basadas en ejemplos verifican los casos que imaginó quien las escribió; los bugs viven en los casos que no imaginó.

Podrías escribir cincuenta ejemplos más. Seguirías adivinando, y el archivo de pruebas se volvería un muro de números que esconde las reglas reales: las partes deben sumar el total, ninguna puede ser negativa y deberían diferir a lo más en un centavo.

## Contexto y fuerzas

- **Los espacios de entradas son enormes.** Incluso dos enteros pequeños dan millones de combinaciones; las cadenas, las listas y los registros anidados dan, en la práctica, infinitas.
- **Quienes escriben el código comparten sus puntos ciegos.** La persona que escribió el código elige ejemplos del mismo modelo mental que produjo el bug.
- **Las reglas suelen ser más fáciles de enunciar que las respuestas.** Quizá no sepas los pagos exactos para 17 centavos en 10 partes, pero sabes que deben sumar 17.
- **Las fallas deben ser comprensibles.** Una entrada aleatoria que falla con 400 elementos no sirve de nada a menos que se pueda reducir.
- **Las pruebas deben ser reproducibles.** La aleatoriedad solo es valiosa si una falla se puede volver a reproducir exactamente.
- **Encontrar propiedades requiere práctica.** Quienes están acostumbrados a los ejemplos a menudo batallan al principio para decir qué es siempre verdad.

## Solución

Escribe las pruebas como afirmaciones cuantificadas universalmente, y deja que una biblioteca busque contraejemplos.

Cada prueba basada en propiedades tiene tres partes:

- **Generadores (arbitraries).** Descripciones del espacio de entradas: enteros en un rango, arreglos de registros, cadenas que coinciden con un patrón. Las bibliotecas componen generadores pequeños en otros grandes.
- **Propiedad.** Una función que recibe las entradas generadas y devuelve verdadero, o lanza una excepción, según si se cumple la regla.
- **Ejecutor.** Genera las entradas (100 por defecto en muchas bibliotecas), verifica la propiedad y, ante una falla, **reduce** la entrada: prueba variaciones más simples (números más pequeños, listas más cortas, menos campos) y conserva cualquiera que siga fallando, hasta llegar a un mínimo local. Reporta ese contraejemplo mínimo junto con una semilla para volver a reproducir la corrida.

La parte difícil es elegir las propiedades. Algunas familias confiables:

- **Invariantes.** Algo que siempre es cierto de la salida: las partes suman el total, una lista ordenada está en orden y tiene los mismos elementos.
- **Viajes de ida y vuelta.** Codificar y luego decodificar devuelve la entrada: `parse(format(x))` es igual a `x`. Ver [conversión de ida y vuelta](https://en.wikipedia.org/wiki/Round-trip_format_conversion).
- **Oráculos.** Compara contra una implementación más simple, más lenta o más vieja que se sabe correcta. Durante una reescritura, el código heredado es un buen oráculo.
- **Relaciones metamórficas.** Cómo cambia la salida cuando cambia la entrada: agregar un artículo nunca baja el total del carrito.
- **Idempotencia.** Hacer algo dos veces es igual a hacerlo una vez: normalizar una dirección dos veces da el mismo resultado que una.
- **Modelos con estado.** Corre secuencias aleatorias de comandos contra el sistema y un modelo simple (por ejemplo, un mapa en memoria que sustituye a una caché), y verifica que coincidan después de cada paso.

Las pruebas basadas en propiedades no reemplazan a los ejemplos. Unos cuantos ejemplos documentan el comportamiento típico y fijan los casos conocidos; las propiedades exploran el espacio a su alrededor.

## Estructura

```mermaid
flowchart LR
    Gen["Generators"] --> Input["Random input"]
    Input --> Prop{"Property holds?"}
    Prop -->|yes, more runs left| Gen
    Prop -->|yes, all runs done| Pass["Pass"]
    Prop -->|no| Shrink["Shrink: try simpler inputs that still fail"]
    Shrink --> Report["Report minimal counterexample and seed"]
```

El ejecutor da vueltas hasta haber verificado el número configurado de entradas o encontrado una falla. Ante una falla, la reducción explora entradas más simples derivadas de la que falló, conservando solo las que siguen fallando. El reporte da el contraejemplo más pequeño que se encontró y la semilla necesaria para reproducir exactamente la corrida.

## Ejemplo

El divisor con el bug del problema redondea cada pago y pone el residuo en el último.

```typescript
// installments.ts (first version)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  const each = Math.round(totalCents / parts);
  const installments = Array<number>(parts - 1).fill(each);
  installments.push(totalCents - each * (parts - 1));
  return installments;
}
```

La prueba basada en propiedades enuncia las reglas directamente, usando fast-check dentro de Vitest.

```typescript
// installments.property.test.ts
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { splitIntoInstallments } from "./installments.js";

const totalCents = fc.integer({ min: 0, max: 10_000_000 });
const parts = fc.integer({ min: 1, max: 48 });

describe("splitIntoInstallments", () => {
  it("never loses or invents money", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(result).toHaveLength(n);
        expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(total);
      }),
    );
  });

  it("produces installments that are non-negative and within one cent of each other", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...result) - Math.min(...result)).toBeLessThanOrEqual(1);
      }),
    );
  });
});
```

La primera propiedad pasa: el truco del residuo sí conserva el total. La segunda falla en unas cuantas corridas, y fast-check reduce el caso aleatorio grande que haya encontrado a algo pequeño. Para este bug, los casos mínimos se ven como 6 centavos en 4 partes, que da `[2, 2, 2, 0]` (una diferencia de dos centavos), o 2 centavos en 4 partes, que da `[1, 1, 1, -1]`. El reporte incluye una semilla y una ruta que puedes volver a pasarle a `fc.assert` para reproducir exactamente esa corrida.

La corrección reparte el residuo de un centavo en un centavo.

```typescript
// installments.ts (fixed)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new RangeError("totalCents must be a non-negative integer");
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError("parts must be a positive integer");
  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
```

Las propiedades de ida y vuelta son igual de rápidas de escribir. Aquí, formatear montos para mostrarlos y volver a analizarlos desde un campo de formulario debe coincidir para cada monto, incluidos el cero, los centavos de un solo dígito y los valores grandes.

```typescript
// money-format.property.test.ts
import { it } from "vitest";
import fc from "fast-check";

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function parseCents(text: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`Not a money amount: ${text}`);
  const [, sign, units, hundredths] = match;
  const value = Number(units) * 100 + Number(hundredths);
  return sign === "-" ? -value : value;
}

it("parse(format(x)) returns x for every safe integer amount", () => {
  fc.assert(
    fc.property(fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }), (cents) => parseCents(formatCents(cents)) === cents),
    { numRuns: 1_000 },
  );
});
```

Intenta cambiar `padStart(2, "0")` por nada: la propiedad falla, y la reducción reporta un valor de centavos de un dígito como 1, formateado como `0.1`, que es justo el caso que una persona con más probabilidad olvidaría.

## Cuándo usarlo

- El código tiene reglas claras que se cumplen para todas las entradas: conversiones, analizadores y serializadores, cálculos con dinero o tiempo, estructuras de datos, ordenamiento y mezcla, codificadores.
- Existe un oráculo confiable: una implementación vieja que estás reemplazando, una versión de referencia lenta o un modelo más simple.
- El espacio de entradas es lo bastante grande o estructurado como para que los ejemplos elegidos a mano se sientan arbitrarios.
- Quieres endurecer código que ya tuvo bugs de casos límite en producción.
- Estás probando componentes con estado (cachés, colas, libros contables) y puedes describir un modelo simple de su comportamiento.

## Cuándo no usarlo

- El comportamiento es una lista de decisiones de negocio específicas sin regla general ("los miembros Gold en Ohio tienen envío gratis los martes"). Los ejemplos, quizá como una [Prueba parametrizada](../prueba-parametrizada/), lo expresan con más claridad.
- La única propiedad que se te ocurre repite la implementación. Una prueba que calcula el valor esperado con el mismo algoritmo no demuestra nada.
- El código es lento o tiene efectos secundarios caros (llamadas de red reales, bases de datos reales), lo que hace poco práctico correr cientos de veces cada prueba. Prueba en su lugar un núcleo de [Función pura](../función-pura/).
- Quieres encontrar caídas y huecos de seguridad en un analizador o un formato binario desde afuera, con guía de cobertura durante horas de corridas. Eso son las [Pruebas de fuzzing](../pruebas-de-fuzzing/), que complementan las pruebas basadas en propiedades.
- El equipo necesita primero una red de seguridad contra regresiones para la salida heredada. La [Prueba de caracterización](../prueba-de-caracterización/) o las [Pruebas de aprobación](../pruebas-de-aprobación/) te llevan ahí más rápido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra casos límite que a nadie se le ocurrió escribir | Las buenas propiedades son más difíciles de pensar que los ejemplos |
| La reducción produce contraejemplos pequeños y legibles | La generación aleatoria puede pasar por alto casos estrechos sin generadores bien diseñados |
| Las pruebas expresan reglas, lo que documenta la intención | Las corridas son más lentas que los ejemplos individuales |
| Una propiedad reemplaza muchos ejemplos repetitivos | El no determinismo necesita manejar semillas para seguir siendo reproducible |
| Los oráculos y los modelos hacen más seguras las reescrituras y las refactorizaciones | Los generadores personalizados para datos del dominio complejos cuestan un esfuerzo real |

La tensión central está entre la amplitud y la precisión. Una propiedad cubre muchas más entradas que cualquier ejemplo, pero dice algo más débil sobre cada una: "las partes suman el total" no dice cuáles son las partes. Los ejemplos son precisos y estrechos. Las suites más fuertes usan ambos: unos cuantos ejemplos que fijan las respuestas esperadas para los casos típicos, y unas cuantas propiedades que resguardan las reglas en todo lo demás.

## Notas de implementación

- **Restringe los generadores a entradas válidas.** Genera lo que acepta la función, y prueba por separado el rechazo de entradas inválidas. Filtrar los valores generados a posteriori (`.filter`) desperdicia corridas si se descarta la mayoría.
- **Ajusta la distribución.** Los valores pequeños y los valores límite encuentran la mayoría de los bugs; las buenas bibliotecas se inclinan hacia ellos, y puedes agregar casos límite explícitos.
- **Registra la semilla.** Imprímela ante una falla, y reprodúcela en los logs de CI o en local. Muchos equipos también conservan cada contraejemplo reducido como una prueba de ejemplo permanente.
- **Mantén rápidas las propiedades.** Cientos de corridas por propiedad se acumulan; mantén en memoria el código que se prueba, sin E/S.
- **Evita repetir el código.** Si tu propiedad contiene la misma aritmética que la implementación, busca en su lugar un invariante, un viaje de ida y vuelta o un oráculo.
- **Prueba las pruebas con estado para los sistemas.** `fc.commands` de fast-check y las pruebas con estado de Hypothesis generan secuencias de operaciones contra un modelo, lo que ha encontrado bugs serios en bases de datos y sistemas distribuidos.
- **Verifica las pruebas mismas.** Las [Pruebas de mutación](../pruebas-de-mutación/) revelan propiedades demasiado débiles para notar cambios reales.
- **Las propiedades son contratos ejecutables.** Combinan bien con el [Diseño por contrato](../diseño-por-contrato/): las precondiciones se vuelven restricciones de los generadores, las postcondiciones se vuelven propiedades.

## Usos conocidos

- QuickCheck para Haskell, la biblioteca original, del artículo de Claessen y Hughes de 2000.
- Quviq QuickCheck para Erlang se ha usado para probar sistemas industriales; John Hughes y sus colegas han publicado casos de estudio, incluido uno sobre el servicio de sincronización de archivos de Dropbox.
- Hypothesis es la biblioteca estándar de pruebas basadas en propiedades para Python, con reducción y pruebas con estado.
- fast-check ofrece pruebas basadas en propiedades para JavaScript y TypeScript y se integra con Vitest y Jest.
- jqwik (Java), FsCheck (.NET), ScalaCheck (Scala) y PropEr (Erlang) llevan el enfoque a otras plataformas.

## Patrones relacionados

- [Pruebas de fuzzing](../pruebas-de-fuzzing/): también generan entradas, pero sobre todo malformadas, normalmente guiadas por cobertura, buscando caídas en lugar de verificar reglas enunciadas.
- [Prueba parametrizada](../prueba-parametrizada/): corre una prueba sobre una tabla fija de ejemplos escritos a mano; las propiedades generan la tabla.
- [Pruebas de mutación](../pruebas-de-mutación/): evalúan si las pruebas, incluidas las propiedades, detectan fallas inyectadas.
- [Prueba de caracterización](../prueba-de-caracterización/): registra salidas actuales específicas; una implementación vieja usada como oráculo convierte la caracterización en una propiedad.
- [Pruebas de aprobación](../pruebas-de-aprobación/): verifican salidas completas contra archivos aprobados, el extremo opuesto de la escala de precisión.
- [Función pura](../función-pura/): el código más fácil de probar con propiedades, porque es rápido y determinista.
- [Diseño por contrato](../diseño-por-contrato/): los contratos enuncian los mismos tipos de reglas que verifican las propiedades.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): las propiedades pueden guiar el diseño tan bien como los ejemplos.

## Referencias y lecturas adicionales

- Koen Claessen y John Hughes, "QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs", *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000. <https://doi.org/10.1145/351240.351266>
- John Hughes, "Experiences with QuickCheck: Testing the Hard Stuff and Staying Sane", en *A List of Successes That Can Change the World*, Springer, 2016.
- John Hughes, Benjamin C. Pierce, Thomas Arts y Ulf Norell, "Mysteries of Dropbox: Property-Based Testing of a Distributed Synchronization Service", IEEE International Conference on Software Testing, Verification and Validation (ICST), 2016.
- Fred Hebert, *Property-Based Testing with PropEr, Erlang, and Elixir*, Pragmatic Bookshelf, 2019. <https://pragprog.com/titles/fhproper/property-based-testing-with-proper-erlang-and-elixir/>
- Scott Wlaschin, "Choosing properties for property-based testing", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/property-based-testing-2/>
- David R. MacIver, "What is Property Based Testing?", Hypothesis. <https://hypothesis.works/articles/what-is-property-based-testing/>
- Documentación de fast-check. <https://fast-check.dev/>
- Documentación de Hypothesis. <https://hypothesis.readthedocs.io/>
- Wikipedia, "QuickCheck". <https://en.wikipedia.org/wiki/QuickCheck>
