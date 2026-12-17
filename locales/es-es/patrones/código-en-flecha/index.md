---
title: Código en flecha
slug: código-en-flecha
category: code-smells
kind: code-smell
summary: Condicionales y bucles anidados a gran profundidad que empujan el trabajo real muy a la derecha, con forma de punta de flecha, difíciles de leer, probar y cambiar.
aliases:
  - Antipatrón de flecha
  - Anidamiento profundo
  - Pirámide de la perdición
  - Arrow Code
  - Arrow Anti-Pattern
  - Deep Nesting
  - Pyramid of Doom
tags:
  - readability
  - control-flow
  - refactoring
  - code-quality
related:
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - complejidad-condicional
  - función-larga
  - infierno-de-callbacks
  - extraer-función
  - descomponer-condicional
  - código-espagueti
  - falla-rápido
---
# Código en flecha

## Resumen

El código en flecha es una función cuyas sentencias `if` y bucles están anidados tan profundo que la sangría forma una punta de flecha que apunta a la derecha, con el trabajo importante enterrado en la punta. Jeff Atwood le puso nombre y lo describió en su publicación de Coding Horror de 2006 «Flattening Arrow Code». Quien lee tiene que tener en mente cada condición que lo envuelve para entender una sola línea, y las ramas `else` que gestionan los fallos terminan lejos de las condiciones a las que pertenecen. La cura habitual es verificar los fallos pronto y retornar, para que el camino principal discurra por el margen izquierdo.

## Síntomas

- Una sangría que sube cuatro, cinco o más niveles, y después baja por una escalera de llaves de cierre.
- El «camino feliz», lo que la función existe para hacer, está en el nivel más profundo de [anidamiento](https://en.wikipedia.org/wiki/Nesting_(computing)).
- Bloques `else` al final de la función que gestionan errores de condiciones verificadas al principio, así que te desplazas para emparejarlos.
- Comentarios en las llaves de cierre como `} // end if customer active`.
- Líneas que se parten o se desplazan horizontalmente porque la sangría se comió la pantalla.
- El análisis estático lo marca: la regla `max-depth` de ESLint, una [complejidad ciclomática](https://en.wikipedia.org/wiki/Cyclomatic_complexity) alta y, sobre todo, una complejidad cognitiva alta, una métrica de SonarSource que añade una penalización por cada nivel de anidamiento.
- En el código asíncrono, la misma forma hecha de callbacks dentro de callbacks, a menudo llamada la «pirámide de la perdición».

## Por qué perjudica

**Quienes leen tienen que mantener una pila en la cabeza.** Para entender la línea de la punta, necesitas saber cada condición que está arriba: el cliente existe, y está activo, y el pedido no se ha enviado, y la ventana no ha pasado, y el importe es positivo. La memoria de trabajo humana es pequeña. Cada nivel extra es otro elemento que quien lee puede soltar.

**La gestión de errores se aleja de su causa.** En el código en flecha, la verificación `if (order)` está en la línea 3 y su `else { throw new Error("Order not found") }` está en la línea 40. Emparejarlos es propenso a errores, y editar uno sin el otro es fácil. Los bugs se esconden en el `else` desemparejado.

**Cada regla nueva lo empeora.** El camino de menor resistencia es envolver la punta existente en un `if` más. La flecha crece un nivel cada vez, y la función nunca se refactoriza porque cada cambio parece pequeño.

**Las pruebas son difíciles de escribir y difíciles de confiar.** Llegar al camino feliz requiere satisfacer cada condición que lo envuelve, y cada fallo inmediato necesita su propia preparación. Los informes de cobertura muestran qué líneas se ejecutaron, pero rara vez dejan claro con qué combinación de condiciones se llegó a una rama.

**Esconde la estructura de la decisión.** Muchas funciones en flecha son en realidad una lista de precondiciones independientes acompañada de una acción. El anidamiento las hace parecer un árbol de decisiones interdependientes, que es algo más complicado de lo que el código de verdad hace.

## Causas

- **El dogma del punto de salida único.** Una antigua regla de estilo de la [programación estructurada](https://en.wikipedia.org/wiki/Structured_programming) dice que cada función debería tener un solo `return` al final. En los lenguajes con excepciones y recolección de basura, esa regla sobre todo obliga a anidar. La publicación de Atwood y la refactorización de cláusulas de guarda de Fowler defienden, en cambio, los retornos anticipados.
- **Crecimiento incremental.** Cada requisito añade un envoltorio más alrededor del núcleo existente.
- **Escribir primero el camino feliz**, y después envolverlo en verificaciones conforme se descubren casos límite.
- **Responsabilidades mezcladas en una función.** La validación, la autorización, la búsqueda y el trabajo real viven en un mismo cuerpo, así que sus condiciones se apilan.
- **Código asíncrono con estilo de callbacks**, donde la continuación de cada paso está anidada dentro de la anterior. En TypeScript, `async`/`await` quita la mayor parte de esta causa.

## Ejemplo

Una herramienta de soporte emite reembolsos. La función creció a lo largo de varios sprints, y cada uno añadió una verificación.

```typescript
interface Order {
  id: string;
  customerId: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "refunded";
  totalCents: number;
  deliveredAt: Date | null;
}
interface Agent { id: string; canRefund: boolean; refundLimitCents: number }
type RefundResult = { ok: true; refundId: string } | { ok: false; reason: string };

declare const orders: { find(id: string): Promise<Order | null> };
declare const gateway: { refund(orderId: string, amountCents: number): Promise<string> };

const REFUND_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (order) {
    if (agent.canRefund) {
      if (order.status === "paid" || order.status === "delivered") {
        if (amountCents > 0 && amountCents <= order.totalCents) {
          if (amountCents <= agent.refundLimitCents) {
            if (
              order.deliveredAt === null ||
              now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY
            ) {
              const refundId = await gateway.refund(order.id, amountCents);
              return { ok: true, refundId };
            } else {
              return { ok: false, reason: "Refund window has closed" };
            }
          } else {
            return { ok: false, reason: "Amount exceeds your refund limit" };
          }
        } else {
          return { ok: false, reason: "Invalid refund amount" };
        }
      } else {
        return { ok: false, reason: `Cannot refund an order that is ${order.status}` };
      }
    } else {
      return { ok: false, reason: "You are not allowed to issue refunds" };
    }
  } else {
    return { ok: false, reason: "Order not found" };
  }
}
```

La única línea que importa, la llamada a la pasarela de pagos, está seis niveles adentro. Para verificar que «Amount exceeds your refund limit» de verdad corresponde a la verificación del límite, tienes que contar llaves. Y cuando producto pide que «los pedidos con una disputa abierta no se puedan reembolsar», la edición obvia es un séptimo nivel.

Mira las condiciones y verás que no dependen de las ramas de las otras. Cada una es una precondición que se cumple o termina la función. Así que invierte cada una en una [guarda](https://en.wikipedia.org/wiki/Guard_(computer_science)) que devuelve de inmediato, y saca la prueba compuesta de fechas a una función con nombre:

```typescript
function withinRefundWindow(order: Order, now: Date): boolean {
  if (order.deliveredAt === null) return true;
  return now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY;
}

const fail = (reason: string): RefundResult => ({ ok: false, reason });

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (!order) return fail("Order not found");
  if (!agent.canRefund) return fail("You are not allowed to issue refunds");
  if (order.status !== "paid" && order.status !== "delivered") {
    return fail(`Cannot refund an order that is ${order.status}`);
  }
  if (amountCents <= 0 || amountCents > order.totalCents) return fail("Invalid refund amount");
  if (amountCents > agent.refundLimitCents) return fail("Amount exceeds your refund limit");
  if (!withinRefundWindow(order, now)) return fail("Refund window has closed");

  const refundId = await gateway.refund(order.id, amountCents);
  return { ok: true, refundId };
}

// Usage
const result = await refundOrder("ord_981", 1500, { id: "agt_7", canRefund: true, refundLimitCents: 5000 }, new Date());
if (!result.ok) console.warn(result.reason);
```

Cada regla es ahora una línea, con su mensaje de fallo al lado. El camino feliz está en el margen izquierdo, al final, donde quienes leen lo buscan. Añadir la regla de las disputas es una guarda más en el lugar obvio. El comportamiento no cambió; una forma rápida de demostrarlo es escribir una prueba por cada motivo de fallo contra la versión antigua, y después ejecutarlas contra la nueva.

Los bucles producen la misma forma. Un `for` sobre pedidos que contiene un `if` por estado que contiene un `for` sobre líneas que contiene un `if` por existencias son cuatro niveles antes de que ocurra cualquier trabajo. Dentro de un bucle, `continue` desempeña el papel que `return` desempeña en una función: sáltate al principio del cuerpo los elementos que no califican, y el procesamiento se queda en un solo nivel. A menudo un `filter` antes del bucle dice lo mismo con todavía más claridad.

Una nota sobre las afirmaciones de legibilidad: las cláusulas de guarda no son solo cuestión de gusto. La complejidad cognitiva, la métrica mencionada arriba, califica la función original mucho más alto que la aplanada, aunque las dos tienen el mismo número de puntos de decisión y, por lo tanto, la misma complejidad ciclomática. El anidamiento es justo lo que hace la diferencia.

Cuando la lista de guardas misma crece, el siguiente paso es separar la validación de la acción: [Extraer función](../extraer-función/) sobre las guardas para producir un `validateRefund` que devuelva el primer fallo, lo que deja a `refundOrder` con dos líneas. Si las reglas empiezan a variar por nivel de cliente o por región, eso es una señal de [Complejidad condicional](../complejidad-condicional/) más que de anidamiento, y aplica otro conjunto de refactorizaciones.

## Refactorizaciones que ayudan

- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): la cura principal. Invierte cada precondición y retorna o lanza un error de forma anticipada.
- [Descomponer condicional](../descomponer-condicional/): ponles nombre a las condiciones compuestas, como `withinRefundWindow`.
- [Extraer función](../extraer-función/): mueve el cuerpo de un bucle profundo o de una rama profunda a su propia función, lo que reinicia el nivel de anidamiento.
- [Consolidar expresión condicional](../consolidar-expresión-condicional/): cuando varias verificaciones anidadas llevan al mismo resultado, combínalas en una sola condición.
- [Dividir bucle](../dividir-bucle/) y [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): cuando el anidamiento viene de bucles que contienen filtros, `filter` y `map` lo aplanan.
- Para las pirámides de callbacks, convierte a `async`/`await` o a cadenas de promesas; ver [Infierno de callbacks](../infierno-de-callbacks/).

## Cuándo usarlo

Algo de anidamiento es honesto y está bien:

- **Dos o tres niveles** donde cada nivel es una parte genuina del algoritmo, como recorrer las filas y columnas de una cuadrícula.
- **Ramas de verdad jerárquicas**, donde la decisión interna solo tiene sentido dentro de la externa y los dos lados de cada rama hacen trabajo real. Las cláusulas de guarda sirven para precondiciones, no para elecciones equilibradas.
- **Ámbitos de recursos que tienen que anidarse**, como una transacción dentro de un bloqueo, sobre todo en lenguajes sin `using` ni `try`-with-resources. Las declaraciones `using` de TypeScript (disponibles desde TypeScript 5.2) pueden aplanar algunos de estos.
- **Bucles internos críticos para el rendimiento** donde extraer funciones perjudica de forma medible y un perfilador lo confirma.

## Cuándo no usarlo

Aplana el código cuando:

- El anidamiento llega a cuatro niveles o más, o al umbral de `max-depth` de tu linter.
- Las condiciones anidadas son precondiciones independientes, cada una con su propio resultado de fallo.
- Las ramas `else` están lejos de su `if`, o las llaves de cierre llevan comentarios.
- Estás a punto de añadir otra condición. Aplana primero y después añade la guarda.
- La función es sensible para la seguridad, como las verificaciones de autorización, donde un `else` mal ubicado puede dar acceso.

## Patrones relacionados

- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): la refactorización que cura este olor.
- [Complejidad condicional](../complejidad-condicional/): un vecino cercano. El código en flecha trata de la forma (la profundidad); la complejidad condicional trata de la cantidad y la variabilidad de la lógica de ramificación, que puede ser plana y aun así difícil de seguir.
- [Función larga](../función-larga/): el código en flecha suele ser largo también, y extraer funciones ayuda con los dos.
- [Infierno de callbacks](../infierno-de-callbacks/): la versión asíncrona de la misma forma, causada por continuaciones anidadas en lugar de condiciones anidadas.
- [Código espagueti](../código-espagueti/): flujo de control sin estructura a lo largo de un programa. El código en flecha es flujo de control demasiado estructurado dentro de una función.
- [Falla rápido](../falla-rápido/): el principio detrás de las cláusulas de guarda: detecta pronto los estados inválidos y detente.

## Referencias y lecturas adicionales

- Jeff Atwood, «Flattening Arrow Code», Coding Horror, 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe Replace Nested Conditional with Guard Clauses y Decompose Conditional. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. Habla de los costes del anidamiento profundo y de técnicas para reducirlo.
- G. Ann Campbell, «Cognitive Complexity: A new way of measuring understandability», white paper de SonarSource. <https://www.sonarsource.com/docs/CognitiveComplexity.pdf>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla de las cláusulas de guarda.
- Documentación de ESLint, regla «max-depth». <https://eslint.org/docs/latest/rules/max-depth>
- Wikipedia, «Pyramid of doom (programming)». <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, «Guard (computer science)». <https://en.wikipedia.org/wiki/Guard_(computer_science)>
