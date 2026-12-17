---
title: Regla del Boy Scout
slug: regla-del-boy-scout
category: principles
kind: principle
summary: Cada vez que toques código, déjalo un poco más limpio de como lo encontraste, para que el trabajo rutinario mejore la base de código de forma constante en lugar de degradarla poco a poco.
aliases:
  - Regla del campamento
  - Refactorización oportunista
  - Boy Scout Rule
  - Campsite Rule
  - Campground Rule
  - Opportunistic Refactoring
tags:
  - refactoring
  - clean-code
  - technical-debt
  - team-practice
related:
  - propiedad-colectiva-del-código
  - revisión-de-código
  - extraer-función
  - renombrar-variable
  - reemplazar-literal-mágico
  - gran-bola-de-lodo
  - reescritura-total
  - integración-continua
---
# Regla del Boy Scout

## Resumen

La Regla del Boy Scout te pide dejar cada pieza de código en la que trabajas un poco mejor de como estaba cuando llegaste. No reescrita, no perfeccionada: un nombre más claro, una función más pequeña, una rama muerta eliminada, una prueba que faltaba. Hechas por todo el mundo, todos los días, estas mejoras pequeñas se suman y empujan en contra de la deriva natural de una base de código hacia el desorden. La regla es un hábito y no un proyecto, y funciona porque cada vez no cuesta casi nada.

## Enunciado

Robert C. Martin popularizó la regla para el software en *Clean Code* (2008) y en su ensayo para *97 Things Every Programmer Should Know* (2010), adaptando una máxima del escultismo:

> Deja el campamento más limpio de como lo encontraste.

Aplicado al código: cuando registras un módulo, debería estar un poco más limpio que cuando lo sacaste. La mejora puede ser diminuta. Lo que importa es la dirección de cada cambio.

## Origen

La frase viene de los Boy Scouts, a quienes se les enseña a dejar un campamento más limpio de como lo encontraron, aunque el desorden fuera de otra persona. El mensaje de despedida de Robert Baden-Powell a los scouts se cita a menudo por la misma idea: intenta dejar el mundo un poco mejor de como lo encontraste.

En el software, la idea surgió de los movimientos de refactorización y ágiles de finales de los noventa. *The Pragmatic Programmer* (1999) de Andrew Hunt y David Thomas advertía contra vivir con «ventanas rotas», tomando prestada la [teoría de las ventanas rotas](https://en.wikipedia.org/wiki/Broken_windows_theory) de la criminología: el descuido visible invita a más descuido. *Refactoring* (1999) de Martin Fowler convirtió los cambios pequeños que preservan el comportamiento en una técnica rutinaria. *Clean Code* de Martin le dio al hábito su nombre pegajoso, y el artículo de Fowler de 2011 «Opportunistic Refactoring» describe la misma práctica, que él llama seguir la regla del campamento: «deja siempre el código en un mejor estado del que lo encontraste». Su charla y artículo posteriores «Workflows of Refactoring» distinguen varias de estas refactorizaciones pequeñas, incluida la refactorización de «recoger la basura», que es la Regla del Boy Scout con otro nombre.

## Explicación

Las bases de código se degradan por defecto. Cada cambio lo hace bajo presión de tiempo alguien que entiende parte del sistema. Un nombre deja de encajar cuando cambia un requisito, una función crece un `if` más, una solución alternativa se queda después de que se corrige el error que rodeaba. Nada de esto es grave por sí solo. Juntos producen [deuda técnica](https://en.wikipedia.org/wiki/Technical_debt) y, con el tiempo, una [Gran bola de lodo](../gran-bola-de-lodo/).

Hay dos respuestas amplias. Una es la limpieza periódica: un «sprint de refactorización», un trimestre de deuda técnica o una [Reescritura total](../reescritura-total/). Son caras, difíciles de justificar ante las partes interesadas y se cancelan con frecuencia. La otra es continua: mejora el código como parte del trabajo que ya te trae a él. La Regla del Boy Scout es la respuesta continua.

La regla tiene algunas propiedades útiles.

- **El esfuerzo sigue al tráfico.** Solo limpias el código que ya estás tocando. El código que cambia a menudo se limpia a menudo; el código que nadie toca se queda como está, lo cual está bien, porque su desorden no le cuesta nada a nadie.
- **El contexto está fresco.** Acabas de leer el código y entenderlo. Ese es el momento más barato para codificar tu comprensión en un mejor nombre o una estructura más clara. Fowler llama a esto refactorización de comprensión.
- **Los incrementos son seguros.** Los cambios pequeños son fáciles de revisar, fáciles de probar y fáciles de revertir.
- **Establece una norma.** Cuando todo el mundo limpia un poco, nadie siente que un área desordenada sea «problema de otra persona». Esto depende de la [Propiedad colectiva del código](../propiedad-colectiva-del-código/): quizá no se te permita ordenar código que no sientes que tienes derecho a cambiar.

La regla trata de algo *un poco* mejor. No es una licencia para rediseñar el módulo al que viniste a corregir una errata. Una mejora acotada mantiene revisable el diff y mantiene a tiempo tu tarea real.

## Ejemplo

Te piden corregir un error en la calculadora de envíos de una tienda en línea: los pedidos de más de 50 $ deberían tener envío gratis, pero los clientes se quejan de que se les cobra de todos modos. Este es el código que encuentras.

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

export function calc(o: Order): number {
  let x = 0;
  let y = 0;
  for (const i of o.items) {
    x += i.w * i.q;
    y += i.p * i.q;
  }
  if (x >= 5000) return 0; // free shipping over $50
  if (o.country !== "US") return 1500 + Math.ceil(x) * 400;
  return 599 + Math.ceil(x) * 150;
}
```

El error es que el umbral compara `x` (el peso) en lugar de `y` (el subtotal). Los nombres escuetos son la razón de que nadie lo notara. Un cambio estricto de «corregir solo el error» cambiaría `x` por `y` y dejaría la trampa para la siguiente persona. El cambio del Boy Scout corrige el error y dedica unos minutos más a hacer que esa clase de error sea difícil de repetir.

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const DOMESTIC_RATE = { baseCents: 599, perKgCents: 150 } as const;
const INTERNATIONAL_RATE = { baseCents: 1_500, perKgCents: 400 } as const;

const sumOf = <T>(values: readonly T[], pick: (value: T) => number): number =>
  values.reduce((total, value) => total + pick(value), 0);

export function shippingCostCents(order: Order): number {
  const subtotalCents = sumOf(order.items, (item) => item.p * item.q);
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const weightKg = sumOf(order.items, (item) => item.w * item.q);
  const rate = order.country === "US" ? DOMESTIC_RATE : INTERNATIONAL_RATE;
  return rate.baseCents + Math.ceil(weightKg) * rate.perKgCents;
}

/** @deprecated Use shippingCostCents. Kept so callers can migrate separately. */
export const calc = shippingCostCents;
```

Fíjate en lo que *no* cambió. Los campos `w`, `q` y `p` de `Item` son igual de crípticos, pero forman parte de un tipo exportado que se usa en toda la base de código, y renombrarlos convertiría la corrección de un error en un cambio de gran alcance. Ese es un candidato para su propia tarea planeada. La función exportada recibió un mejor nombre, con un alias obsoleto para que quienes la llaman sigan compilando. Las mejoras se quedaron dentro del campamento.

Una prueba fija el error y el comportamiento deseado, así que la limpieza también queda protegida.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingCostCents } from "./shipping.js";

test("orders at or above $50 ship free regardless of weight", () => {
  const order = { country: "US", items: [{ sku: "ANVIL-01", w: 40, q: 1, p: 6_000 }] };
  assert.equal(shippingCostCents(order), 0);
});

test("international orders below the threshold pay base plus per-kg rate", () => {
  const order = { country: "DE", items: [{ sku: "MUG-02", w: 0.4, q: 3, p: 900 }] };
  assert.equal(shippingCostCents(order), 1_500 + 2 * 400); // 1.2 kg rounds up to 2
});
```

En el pull request, la historia más limpia tiene dos commits: uno que refactoriza sin cambiar el comportamiento (renombres, constantes, extracción) y otro que corrige la comparación. Quienes revisan pueden verificar cada uno en sus propios términos, y la [Revisión de código](../revisión-de-código/) se mantiene rápida.

## Cuándo usarlo

- Ya estás cambiando un archivo para corregir un error o agregar una funcionalidad, y notas algo confuso cerca.
- Tuviste que esforzarte para entender un fragmento de código; captura esa comprensión en nombres, funciones extraídas o una prueba antes de seguir.
- La base de código es de larga vida y cambia activamente, así que las mejoras pequeñas se pagarán muchas veces.
- El equipo comparte la propiedad del código y está de acuerdo en que las limpiezas pequeñas pertenecen a los pull requests ordinarios.
- Tienes pruebas, o puedes agregar una rápido, que protegen el comportamiento alrededor del que estás ordenando.

## Cuándo no usarlo

- Durante una corrección de emergencia en producción. Publica el cambio seguro más pequeño y luego vuelve a limpiar en un cambio separado.
- Cuando la limpieza «pequeña» se propaga a través de fronteras de módulos, API públicas o esquemas de base de datos. Eso es una refactorización planeada, no un hábito scout.
- En código sin pruebas y con un comportamiento sutil, donde incluso un renombre podría esconder un cambio de significado. Agrega primero una prueba de caracterización o déjalo.
- En código generado, incluido desde fuera o de terceros que se sobrescribirá.
- Cuando el equipo no ha acordado qué significa «mejor». Los cambios de estilo unilaterales crean agitación y diffs ruidosos.
- En código que está por borrarse. Limpiar un edificio condenado es esfuerzo desperdiciado.

## Cómo aplicar el principio

Ponle un límite de tiempo. Una regla práctica útil es que la limpieza debería ocupar una fracción pequeña de la tarea principal. Si crece, detente, termina tu tarea y registra la idea más grande como un elemento del backlog.

Elige las mejoras que eliminan una trampa. Los mejores cambios del Boy Scout son los que habrían evitado el error o la confusión con la que te acabas de topar: [Renombrar variable](../renombrar-variable/) para un nombre engañoso, [Extraer función](../extraer-función/) para un bloque que necesitaba un comentario, [Reemplazar literal mágico](../reemplazar-literal-mágico/) para un número sin explicación, quitar una rama muerta que te confundió.

Separa la refactorización del cambio de comportamiento. Usa commits separados, o al menos bloques claramente separados, para que quienes revisan puedan comprobar que la refactorización preserva el comportamiento y que la corrección hace lo que dice.

Apóyate en las herramientas. Los renombres automáticos, los formateadores y los linters hacen que muchas limpiezas sean mecánicas y seguras. La [Integración continua](../integración-continua/) detecta el error ocasional en minutos.

Hazlo una norma del equipo, no una cruzada personal. Acordadlo en un acuerdo de trabajo o una retrospectiva, y tratad las limpiezas pequeñas en los pull requests como bienvenidas y no como un desbordamiento del alcance.

## Mal uso y límites

El mal uso más común es el desbordamiento del alcance disfrazado de virtud. Alguien corrige un error de una línea y envía un diff de 900 líneas que reformatea el archivo, renombra la mitad del módulo y cambia una firma pública. La revisión lleva días, la fusión choca con otras tres ramas y nadie puede saber qué línea corrigió el error. Eso es lo opuesto de dejar el campamento más limpio; es mudar el campamento.

Un segundo mal uso es la agitación guiada por el gusto: reemplazar un estilo aceptable por otro porque lo prefieres. Si el equipo no ha acordado que la forma nueva es mejor, el cambio es ruido. Los debates de formato se resuelven mejor una sola vez, con un formateador.

La regla también tiene límites. No puede corregir problemas estructurales que abarcan el sistema, como un grafo de dependencias enredado o un modelo de dominio equivocado. Esos necesitan trabajo deliberado y planeado, quizá una [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) o una serie de refactorizaciones más grandes. Y la regla solo ayuda donde la gente trabaja. Un módulo descuidado que nadie toca nunca se limpiará con ella, lo cual suele estar bien, hasta que alguien necesita cambiarlo.

Por último, la regla necesita espacio. Si cada tarea se estima como si la limpieza no existiera, la gente se la saltará. Los equipos que quieren el beneficio tienen que aceptar que la corrección de un error a veces lleva veinte minutos más.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mejora continua y de bajo coste sin proyectos dedicados de limpieza | Cada cambio lleva un poco más de tiempo |
| El esfuerzo va a donde el código de verdad está cambiando | Las áreas que nadie toca nunca mejoran |
| Usa la comprensión fresca cuando es más barato registrarla | Mezclar refactorización y cambios de comportamiento puede confundir la revisión |
| Incrementos pequeños, seguros y revisables | Se desliza fácilmente hacia el desbordamiento del alcance o la agitación de estilo |
| Construye una cultura compartida de cuidado por la base de código | No puede corregir problemas estructurales de todo el sistema |

La tensión central está entre el enfoque y el cuidado. Cada minuto dedicado a ordenar es un minuto que no se dedica a la tarea que te pidieron, y aun así un equipo que nunca ordena paga un impuesto creciente en cada tarea futura. La regla resuelve esto manteniendo cada mejora pequeña, local y atada a un trabajo que ya está en curso. Mantén la limpieza proporcional, mantenla separada en la historia y deja que las mejoras grandes se vuelvan trabajo planeado en lugar de polizones.

## Patrones relacionados

- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): le da a todo el mundo permiso de mejorar cualquier código que toque, un requisito previo de la regla.
- [Revisión de código](../revisión-de-código/): donde se revisan las limpiezas pequeñas; los commits separados mantienen rápidas las revisiones.
- [Extraer función](../extraer-función/): una de las mejoras pequeñas más comunes que pide la regla.
- [Renombrar variable](../renombrar-variable/): la forma más barata de registrar una comprensión nueva en el código.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): convierte los números sin explicación en constantes con nombre, como en el ejemplo.
- [Gran bola de lodo](../gran-bola-de-lodo/): el estado hacia el que derivan las bases de código cuando nadie limpia sobre la marcha.
- [Reescritura total](../reescritura-total/): la alternativa cara y arriesgada a la mejora continua y pequeña.
- [Integración continua](../integración-continua/): detecta rápido los errores de los cambios pequeños y frecuentes.

## Referencias y lecturas adicionales

- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008.
- Robert C. Martin, «The Boy Scout Rule», en Kevlin Henney (editor), *97 Things Every Programmer Should Know*, O'Reilly Media, 2010.
- Martin Fowler, «Opportunistic Refactoring», martinfowler.com, 2011. <https://martinfowler.com/bliki/OpportunisticRefactoring.html>
- Martin Fowler, «Workflows of Refactoring», martinfowler.com, 2014. <https://martinfowler.com/articles/workflowsOfRefactoring/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. Ver la discusión sobre la entropía del software y las ventanas rotas.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para agregar pruebas antes de limpiar código que no las tiene.
- Martin Fowler, «TechnicalDebt», martinfowler.com, 2019. <https://martinfowler.com/bliki/TechnicalDebt.html>
