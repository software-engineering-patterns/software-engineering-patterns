---
title: Peor es mejor
slug: peor-es-mejor
category: principles
kind: principle
summary: Un diseño simple e incompleto que se publica y se extiende pronto a menudo le gana a uno correcto y completo que llega tarde, porque la simplicidad de la implementación impulsa la adopción y la mejora.
aliases:
  - Estilo Nueva Jersey
  - El enfoque de Nueva Jersey
  - Worse Is Better
  - New Jersey Style
  - The New Jersey Approach
tags:
  - design-philosophy
  - simplicity
  - adoption
  - evolutionary-design
related:
  - mantenlo-simple
  - ley-de-gall
  - producto-mínimo-viable
  - no-vas-a-necesitarlo
  - efecto-del-segundo-sistema
  - gran-diseño-por-adelantado
  - esqueleto-ambulante
  - principio-de-la-mínima-sorpresa
---
# Peor es mejor

## Resumen

Peor es mejor es el nombre que Richard P. Gabriel le dio a una filosofía de diseño que pone la simplicidad de la implementación por encima de todo lo demás, incluida la simplicidad de la interfaz, la consistencia e incluso algo de corrección. Gabriel sostuvo que el software construido así tiende a ganar: es rápido de escribir, fácil de portar, suficientemente bueno para la mayoría de las personas usuarias, y por eso se extiende, y una vez que se extendió, la gente lo mejora. «Lo correcto», diseñado con cuidado para ser completo y consistente, a menudo llega demasiado tarde o demasiado pesado para importar. Léelo como una observación sobre cómo sobrevive el software, y como una advertencia sobre los costes que les pasas a tus usuarios cuando lo sigues.

## Enunciado

Gabriel describió la filosofía de peor es mejor contrastándola con lo que llamó el enfoque del MIT, o «lo correcto». Ambos valoran las mismas cuatro cualidades, simplicidad, corrección, consistencia y completitud, pero las ordenan de forma distinta. En la versión de peor es mejor:

> Simplicidad: el diseño debe ser simple, tanto en la implementación como en la interfaz. Es más importante que la implementación sea simple que la interfaz. La simplicidad es la consideración más importante de un diseño.

La corrección sigue siendo obligatoria «en todos los aspectos observables», pero «es un poco mejor ser simple que correcto». Tanto la consistencia como la completitud se pueden sacrificar para mantener simple la implementación. La afirmación que le da filo al ensayo es que esta filosofía, «incluso en su forma de hombre de paja, tiene mejores características de supervivencia que lo correcto».

## Origen

Gabriel dirigió Lucid, Inc., una empresa de Common Lisp, de 1984 a 1994. Según su propio relato, la frase empezó como una broma en el porche de Lucid en la primavera de 1989, cuando alguien preguntó por qué la gente pensaba que C y Unix eran mejores que Lisp. Desarrolló la broma hasta convertirla en una sección de una conferencia magistral titulada «Lisp: Good News, Bad News, How to Win Big», preparada para la conferencia EuroPAL e impartida en 1990. La sección «The Rise of Worse is Better» la extrajo Jamie Zawinski, circuló por correo electrónico y se volvió mucho más famosa que el resto de la charla. La revista AI Expert la volvió a publicar en 1991.

La historia central del ensayo es el problema del «PC loser-ing». Cuando una llamada al sistema de Unix se interrumpe a la mitad, lo correcto es que el sistema operativo dé marcha atrás y restaure el estado del programa para que la llamada pueda reanudarse de forma transparente. Unix tomó el camino más simple: la llamada al sistema termina antes de tiempo y devuelve un código de error, y un programa correcto revisa el código y lo intenta de nuevo. Gabriel cuenta que un diseñador del MIT objetó que la implementación era simple pero la interfaz era compleja, y que el diseñador de Unix respondió que ese era exactamente el compromiso correcto. Cualquiera que haya escrito un bucle de reintento alrededor de `EINTR` se ha topado con la consecuencia.

Gabriel nunca zanjó la cuestión. Escribió una réplica, «Worse Is Better Is Worse», bajo el seudónimo Nickieben Bourbaki, y luego una réplica a esa, «Is Worse Really Better?», publicada en el *Journal of Object-Oriented Programming* en 1992. En 2000 escribió dos artículos de postura para un panel de OOPSLA, uno en contra de la idea y otro a favor. Su propio resumen en su sitio web es «Decidid vosotros». El artículo [worse is better](https://en.wikipedia.org/wiki/Worse_is_better) de Wikipedia rastrea el debate posterior.

## Explicación

El argumento descansa en unos cuantos mecanismos.

**Las implementaciones simples se publican antes.** Un diseño que no insiste en gestionar cada caso lo puede construir un equipo pequeño en poco tiempo. Llega a las personas usuarias mientras el diseño de lo correcto todavía se está especificando.

**Las implementaciones simples se extienden.** El ejemplo de Gabriel son los primeros C y Unix: fáciles de compilar, fáciles de portar, ligeros en recursos. La mitad de los ordenadores que existen son peores que la mediana, observó, y Unix y C funcionaban bien en ellos. Los llamó «los virus de ordenador definitivos».

**La adopción compra mejoras.** Una vez que un sistema tiene usuarios, esos usuarios lo mejoran. El ensayo predice que un sistema de peor es mejor primero ganará aceptación, luego acostumbrará a sus usuarios a esperar menos y después se mejorará hasta un punto que es casi lo correcto. Mientras tanto, el sistema de lo correcto, con menos usuarios, recibe menos atención.

**Lo correcto tiene dos modos de fallo.** En el escenario del «sistema grande y complejo», tarda tanto en construirse que se publica tarde, grande y lento. En el escenario de la «joya como un diamante», es pequeño y perfecto pero tarda una eternidad en diseñarse e implementarse, y por eso pierde su momento.

El matiz importante es *a dónde* va la complejidad. Peor es mejor no elimina la complejidad; mueve parte de ella de quien implementa a quien usa. El bucle de reintento de `EINTR` es complejidad que cada llamador escribe porque el kernel no lo hizo. Esa transferencia es barata cuando quienes usan el sistema son programadores que pueden absorberla, y cara cuando no lo son.

Este principio se solapa con otros del catálogo pero no es lo mismo. [Mantenlo simple](../mantenlo-simple/) recomienda la simplicidad en general, sin poner la implementación por encima de la interfaz. La [Ley de Gall](../ley-de-gall/) dice que los sistemas complejos que funcionan evolucionan a partir de sistemas simples que funcionan, una afirmación sobre cómo hacer crecer los sistemas y no sobre qué cualidades sacrificar. El [Producto mínimo viable](../producto-mínimo-viable/) es una técnica de descubrimiento de producto orientada a aprender; peor es mejor es una filosofía de diseño orientada a sobrevivir. [No vas a necesitarlo](../no-vas-a-necesitarlo/) te dice que no construyas funcionalidades especulativas; peor es mejor va más allá y tolera asperezas en las funcionalidades que sí construyes.

## Ejemplo

Imagina un servicio de inventario que importa los niveles de existencias de los almacenes. El diseño de lo correcto promete una importación transaccional, reanudable y de exactamente una vez con una sola llamada limpia: `importStockLevels(batch): Promise<void>`. Lograr eso necesita una tabla de trabajos durable, puntos de control y recuperación después de las caídas. La versión de peor es mejor hace menos y lo dice en su interfaz.

```typescript
export interface StockLevel {
  warehouseId: string;
  sku: string;
  onHand: number;
  observedAt: string; // ISO 8601 timestamp from the warehouse system
}

export type ImportResult =
  | { status: "complete"; processed: number }
  | { status: "partial"; processed: number; reason: "time-budget" | "conflict" };

interface StockStore {
  upsertIfNewer(level: StockLevel): Promise<"written" | "stale">;
}

// Simple implementation: process in order, stop when the time budget runs out, report how far it got.
// Upserts are idempotent and keyed by observedAt, so re-sending a batch is always safe.
export async function importStockLevels(
  store: StockStore,
  batch: readonly StockLevel[],
  budgetMs = 5_000,
  now: () => number = Date.now,
): Promise<ImportResult> {
  const deadline = now() + budgetMs;
  let processed = 0;
  for (const level of batch) {
    if (now() >= deadline) return { status: "partial", processed, reason: "time-budget" };
    await store.upsertIfNewer(level);
    processed++;
  }
  return { status: "complete", processed };
}
```

La implementación es un bucle. No hay tabla de trabajos, ni punto de control, ni código de recuperación, porque la interfaz empuja esas preocupaciones hacia quien llama: si el resultado es parcial, envía el resto de nuevo. Las escrituras idempotentes hacen que eso sea seguro, de la misma forma en que una [Clave de idempotencia](../clave-de-idempotencia/) hace seguro un pago reintentado.

```typescript
export async function syncWarehouse(
  store: StockStore,
  levels: readonly StockLevel[],
): Promise<number> {
  let remaining = levels;
  let total = 0;
  for (let attempt = 0; remaining.length > 0; attempt++) {
    if (attempt >= 20) throw new Error(`Stock import stalled with ${remaining.length} levels left`);
    const result = await importStockLevels(store, remaining);
    total += result.processed;
    remaining = remaining.slice(result.processed);
  }
  return total;
}
```

Este es el compromiso de `EINTR` con ropa moderna. El equipo del servicio publicó en días en lugar de semanas, las integraciones con los almacenes empezaron a fluir y el uso real pudo mostrar si alguna vez valía la pena construir la versión de lo correcto. El coste también es visible: cada cliente necesita un bucle como `syncWarehouse`, y un cliente que ignora `"partial"` pierde datos en silencio. Si hay tres clientes internos, ese coste es trivial. Si hay trescientos socios externos, no lo es, y una biblioteca o el endpoint de lo correcto empiezan a pagarse solos.

## Cuándo usarlo

- Estás entrando a un espacio donde estar disponible pronto importa más que estar completo, y esperas iterar.
- Tus usuarios son personas que desarrollan u operan y pueden absorber algo de complejidad de la interfaz a cambio de algo que funcione ahora.
- La implementación debe ejecutarse en muchos entornos (dispositivos, plataformas, runtimes), y un núcleo pequeño y portátil llegará más lejos.
- Todavía no estás seguro de qué es lo correcto, y una versión simple te lo enseñará.
- Las asperezas son recuperables: un resultado parcial, un reintento, un paso manual, no dinero perdido ni personas heridas.

## Cuándo no usarlo

- Los fallos de corrección son peligrosos o irreversibles: dispositivos médicos, libros contables financieros, sistemas de seguridad física, fronteras de seguridad.
- La interfaz quedará congelada por mucho tiempo (un protocolo público, un formato de archivo, un SDK muy usado), así que la complejidad que les pasas a quienes llaman se pagará millones de veces.
- Tus usuarios no están equipados para gestionar la complejidad que les empujas, y la vivirán como errores.
- La consistencia es el producto, por ejemplo un lenguaje de consultas o un sistema de tipos donde cada excepción multiplica la confusión.
- Usas la frase como pretexto para el descuido. Gabriel fue explícito en que «el virus inicial tiene que ser básicamente bueno».

## Cómo aplicar el principio

Decide qué cualidades estás intercambiando y pon la decisión por escrito. «Devolvemos resultados parciales en lugar de garantizar que se complete» es una decisión de diseño; «la importación a veces se detiene» es un informe de error esperando a ocurrir.

Mantén correcto el núcleo en lo que sí afirma. Peor es mejor tolera lo incompleto y lo inconsistente; no tolera un sistema que miente en silencio. En el ejemplo, el tipo de resultado es honesto sobre el trabajo parcial.

Haz que la complejidad empujada hacia fuera sea fácil de gestionar. Si quienes llaman deben reintentar, haz idempotentes las operaciones. Si quienes llaman deben revisar un estado, usa un tipo que obligue a revisarlo. Un [Tipo resultado](../tipo-resultado/) o una unión discriminada convierte un código de error fácil de ignorar en algo que el compilador le recuerda a la gente.

Planea el camino de mejora. El arco optimista del ensayo termina con el sistema «mejorado hasta un punto que es casi lo correcto». Eso solo ocurre si el diseño simple deja espacio para crecer. Un [Esqueleto ambulante](../esqueleto-ambulante/) es una buena forma para esto: de punta a punta, delgado y listo para engrosarse.

Vuelve a evaluar a medida que crece el público. El compromiso que es barato con diez usuarios puede ser caro con diez mil. Vigila el momento en que cada cliente escribe la misma solución alternativa, y devuelve ese trabajo a la implementación.

## Mal uso y límites

El principio describe lo que tiende a *ganar*, no lo que es *bueno*. La propia ambivalencia de Gabriel es una guía útil. Muchos éxitos de peor es mejor dejaron largas colas de costes: el acceso a memoria sin verificar de C, las reglas de comillas del shell y los primeros protocolos web sin seguridad se extendieron mucho y luego llevaron décadas de esfuerzo en parchearse. La supervivencia y la calidad son cosas distintas.

También es fácil malinterpretarlo como «publica basura». El ensayo supone un diseño simple que es fundamentalmente sólido y correcto en su comportamiento observable. Un sistema que es complicado por dentro y complicado de usar no es peor es mejor; simplemente es peor.

No lo confundas con evitar el diseño. Los diseñadores de Nueva Jersey tomaron una decisión deliberada sobre dónde debía vivir la complejidad. El error opuesto, intentar que todo esté bien antes de publicar, es el [Gran diseño por adelantado](../gran-diseño-por-adelantado/), y su resultado tardío e inflado se parece a lo que Fred Brooks llamó el [Efecto del segundo sistema](../efecto-del-segundo-sistema/).

Por último, el compromiso interactúa con el [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/). Las rarezas de la interfaz que se desprenden de una implementación simple pueden sorprender a las personas usuarias. Puedes aceptar algo de sorpresa, pero cuéntala como un coste real.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Se publica antes y llega a las personas usuarias mientras todavía se descubren las necesidades | Empuja la complejidad hacia cada llamador o persona usuaria |
| Las implementaciones pequeñas son fáciles de portar, revisar y mantener | Las rarezas de la interfaz se vuelven permanentes una vez que se adoptan ampliamente |
| La adopción temprana trae retroalimentación y colaboradores | Lo incompleto puede confundirse con lo incorrecto, lo que erosiona la confianza |
| Evita el fallo tardío y sobreconstruido de lo correcto | Los costes a largo plazo de los atajos tempranos pueden empequeñecer los ahorros |
| Deja espacio para aprender qué significa en realidad «correcto» | Puede volverse un pretexto para el descuido |

La tensión central está entre el tiempo y la distribución de la complejidad. Peor es mejor compra tiempo al mantener pequeña la implementación y deja que quienes usan el sistema paguen parte de lo que quedó fuera. Es un buen trato cuando los usuarios son pocos y capaces y los atajos son reversibles, y uno malo cuando la interfaz quedará congelada, el público es amplio o los modos de fallo son graves. Haz el intercambio a sabiendas, di qué intercambiaste y planea devolver la complejidad hacia dentro una vez que el sistema se haya ganado su lugar.

## Patrones relacionados

- [Mantenlo simple](../mantenlo-simple/): la preferencia general por la simplicidad; peor es mejor favorece específicamente una implementación simple por encima de una interfaz simple.
- [Ley de Gall](../ley-de-gall/): explica por qué funciona empezar simple; los sistemas complejos que funcionan crecen a partir de sistemas simples que funcionan.
- [Producto mínimo viable](../producto-mínimo-viable/): una técnica de producto para aprender con el menor esfuerzo, a menudo construida con el espíritu de peor es mejor.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): pospone las funcionalidades especulativas; peor es mejor también acepta asperezas en las funcionalidades que construyes.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): la continuación sobreconstruida contra la que advierte peor es mejor.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): el antipatrón de intentar especificar por completo lo correcto antes de publicar nada.
- [Esqueleto ambulante](../esqueleto-ambulante/): un sistema delgado, funcional y de punta a punta que se puede mejorar hacia lo correcto.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): el coste de interfaz que peor es mejor acepta a sabiendas.

## Referencias y lecturas adicionales

- Richard P. Gabriel, «Lisp: Good News, Bad News, How to Win Big», conferencia magistral preparada para EuroPAL, impartida en 1990; publicada de nuevo en *AI Expert*, 1991. El extracto «The Rise of Worse is Better»: <https://www.dreamsongs.com/RiseOfWorseIsBetter.html>
- Richard P. Gabriel, «Worse Is Better», dreamsongs.com. La historia del ensayo y sus réplicas, contada por su autor. <https://www.dreamsongs.com/WorseIsBetter.html>
- Nickieben Bourbaki (Richard P. Gabriel), «Worse Is Better Is Worse», 1991–1992. <https://www.dreamsongs.com/Files/worse-is-worse.pdf>
- Richard P. Gabriel, «Is Worse Really Better?», *Journal of Object-Oriented Programming*, 1992. <https://www.dreamsongs.com/Files/IsWorseReallyBetter.pdf>
- Richard P. Gabriel, *Patterns of Software: Tales from the Software Community*, Oxford University Press, 1996. <https://www.dreamsongs.com/Files/PatternsOfSoftware.pdf>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. Sobre el efecto del segundo sistema, el fallo opuesto.
- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003. Un relato favorable de la tradición de diseño de Unix que Gabriel llamó el estilo Nueva Jersey.
- Wikipedia, «Worse is better». <https://en.wikipedia.org/wiki/Worse_is_better>
