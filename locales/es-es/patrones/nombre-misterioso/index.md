---
title: Nombre misterioso
slug: nombre-misterioso
category: code-smells
kind: code-smell
summary: Una función, variable, campo, tipo o módulo cuyo nombre no dice lo que hace o lo que guarda, así que cada lector tiene que deducir su significado a partir del código.
aliases:
  - Nombre poco comunicativo
  - Malos nombres
  - Mysterious Name
  - Uncommunicative Name
  - Poor Naming
tags:
  - readability
  - naming
  - refactoring
  - maintainability
related:
  - renombrar-variable
  - renombrar-campo
  - cambiar-declaración-de-función
  - lenguaje-ubicuo
  - interfaz-que-revela-la-intención
  - número-mágico
  - comentarios
  - argumento-bandera
---
# Nombre misterioso

## Resumen

Un nombre misterioso es un identificador que esconde su significado: `calc`, `data2`, `tmp`, `handle`, `mgr`, `f`. Puedes leer el código que lo usa y aun así no saber qué representa, así que abres la definición, después a los llamadores de la definición, y reconstruyes el significado en tu cabeza cada vez. Martin Fowler lo pone primero en la lista de [olores de código](https://en.wikipedia.org/wiki/Code_smell) de la segunda edición de *Refactoring*, porque los nombres claros son lo más barato y efectivo que puedes hacer por la legibilidad. El *Refactoring Workbook* de William Wake llama al mismo olor «Uncommunicative Name» (nombre poco comunicativo).

## Síntomas

- Letras sueltas o abreviaturas fuera de alcances diminutos: `d`, `r`, `qty2`, `custAcctMgr`.
- Palabras genéricas que encajan con cualquier cosa: `data`, `info`, `item`, `value`, `result`, `process`, `handle`, `manager`, `util`, `helper`.
- Hermanos numerados: `calculate` y `calculate2`, `order` y `orderNew`, `tmp` y `tmp1`.
- Nombres que describen el mecanismo en lugar del propósito: `loopThroughList`, `stringMap`, `doHttpCall`.
- Nombres que mienten. Un `getUser` que crea una persona usuaria cuando no existe ninguna, un `isValid` que también guarda, un `total` que excluye los impuestos mientras que cada otro «total» de la base de código los incluye.
- Comentarios junto a las declaraciones que traducen el nombre: `let t = 0; // total in cents`.
- Parámetros booleanos cuyo significado es invisible en el punto de llamada: `calc(lines, true, 0.0825)`.
- Revisores que preguntan una y otra vez «¿qué es esto?» en la revisión de código, o integrantes nuevos del equipo que hacen la misma pregunta sobre el mismo identificador.

## Por qué perjudica

El código se lee mucho con más frecuencia de lo que se escribe. Cada vez que alguien lee un nombre misterioso, paga un pequeño impuesto: retener el identificador en la memoria de trabajo, ir a averiguar qué significa, volver e intentar no olvidarlo. *The Programmer's Brain* de Felienne Hermans describe por qué esto es caro: la memoria de trabajo es pequeña, y cada símbolo sin explicación ocupa un espacio que podría haber guardado el problema real.

El impuesto se acumula de cuatro formas.

- **Leer mal se convierte en bugs.** Si `amount` está en dólares en un módulo y en céntimos en otro, tarde o temprano alguien los suma. Un nombre como `amountCents` hace visible ese error en la línea donde ocurre.
- **La búsqueda deja de funcionar.** No puedes buscar con grep cada lugar donde el código gestiona el impuesto sobre las ventas si la tasa de impuesto se llama `r` en un archivo y `pct` en otro.
- **Los problemas de diseño se esconden.** Una función que no puedes nombrar normalmente hace más de una cosa, o hace algo que todavía no entiendes del todo. Un nombre vago como `processOrder` deja que una función crezca sin que nadie note que ahora valida, pone precios, reserva existencias y envía correos. Un nombre preciso habría hecho obvia esa deriva.
- **El conocimiento se queda en las cabezas.** El autor sabe qué significa `f`. Cuando se va, ese conocimiento se va con él, y la siguiente persona lo tiene que redescubrir a partir del comportamiento, a menudo ejecutando el código en un depurador.

El punto de Fowler en *Refactoring* es que renombrar no es cosmético. Cuando te cuesta encontrar un buen nombre, esa dificultad es información: te dice que el diseño está confuso.

## Causas

- **Poner nombres es difícil, y el primer borrador se escribe bajo presión.** La famosa ocurrencia de Phil Karlton incluye ponerle nombre a las cosas entre las dos cosas difíciles de las ciencias de la computación, y la entrada «TwoHardThings» del bliki de Fowler reúne las variantes. El primer nombre a menudo es un marcador de posición que nunca se revisó.
- **El entendimiento llega después del código.** Le pones nombre a una función antes de saber exactamente en qué se va a convertir. Una vez que funciona, el nombre ya no coincide.
- **Miedo a renombrar.** En las bases de código sin pruebas ni buenas herramientas, renombrar parece arriesgado, así que la gente deja en paz los malos nombres. Los nombres exportados en las API públicas parecen todavía más arriesgados.
- **Hábitos de otros entornos.** Los nombres cortos tenían sentido cuando los identificadores tenían límites de longitud o cuando las pantallas tenían 80 columnas de ancho. Se trasladaron a lenguajes y editores donde esos límites ya no existen.
- **Falta de vocabulario del dominio.** Si el equipo no tiene palabras compartidas para los conceptos del negocio, los desarrolladores inventan las suyas, y cada uno inventa distinto. Esto es lo que atiende el [Lenguaje ubicuo](../lenguaje-ubicuo/).
- **Copiar nombres de una capa inferior.** Una columna de la base de datos llamada `STS_CD` se convierte en un campo llamado `stsCd` y se extiende hacia arriba por el código.

## Ejemplo

Esta función vive en el servicio de checkout de una tienda en línea. Funciona, tiene pruebas y nadie la quiere tocar.

```typescript
interface Itm {
  s: string;
  q: number;
  p: number;
  t: number;
}

export function calc(d: Itm[], f: boolean, r: number): number {
  let tmp = 0;
  for (const x of d) {
    let v = x.q * x.p;
    if (x.t === 2) v = v * 0.9;
    tmp += v;
  }
  if (f) tmp = tmp + tmp * r;
  return Math.round(tmp);
}

// Somewhere in the checkout handler:
const res = calc(cart.lines, !customer.taxExempt, region.rate);
```

Para entender `calc` tienes que contestar una lista de preguntas. ¿Qué es `t === 2`? (Un nivel de precios; 2 significa «miembro»). ¿`p` está en dólares o en céntimos? (En céntimos). ¿Qué es `0.9`? (Un descuento del 10 % para miembros). ¿Qué hace `f`? (Decide si se añade el impuesto sobre las ventas). ¿Qué es `r`? (La tasa del impuesto sobre las ventas de la región de envío). Nada de eso está escrito en ningún sitio excepto en las cabezas de las personas que lo escribieron.

Aquí está la misma lógica después de una serie de renombramientos, un [Extraer función](../extraer-función/) y el reemplazo de los números mágicos con valores con nombre. El comportamiento es idéntico.

```typescript
type Cents = number;
type PricingTier = "standard" | "member";

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: Cents;
  pricingTier: PricingTier;
}

const MEMBER_DISCOUNT_RATE = 0.1;

function lineSubtotalCents(line: CartLine): Cents {
  const gross = line.quantity * line.unitPriceCents;
  return line.pricingTier === "member" ? gross * (1 - MEMBER_DISCOUNT_RATE) : gross;
}

export function cartTotalCents(lines: readonly CartLine[], salesTaxRate: number): Cents {
  const subtotal = lines.reduce((sum, line) => sum + lineSubtotalCents(line), 0);
  return Math.round(subtotal * (1 + salesTaxRate));
}

// The checkout handler now reads like a sentence.
const salesTaxRate = customer.taxExempt ? 0 : region.salesTaxRate;
const totalCents = cartTotalCents(cart.lines, salesTaxRate);
```

Cambiaron tres cosas además de las letras. El booleano `f` desapareció: una tasa de impuesto de cero ya significa «sin impuesto», así que el llamador expresa la exención de impuestos donde pertenece la decisión (ver [Argumento bandera](../argumento-bandera/)). El código numérico del nivel se convirtió en una unión de literales de cadena, así que `2` ya no se puede confundir con algún otro nivel. Y la unidad aparece en los nombres (`Cents`, `unitPriceCents`), lo que hace que un bug de dólares más céntimos se vea mal a simple vista.

Si `calc` se exporta desde un paquete compartido y otros equipos la llaman, no la puedes renombrar en un solo commit. Usa la forma de migración de [Cambiar declaración de función](../cambiar-declaración-de-función/): añade la función nueva, haz que la antigua delegue en ella, marca la antigua como obsoleta y quítala una vez que los llamadores se hayan trasladado.

```typescript
/** @deprecated Use cartTotalCents. Remove after the mobile app release that stops calling it. */
export function calc(d: CartLine[], f: boolean, r: number): Cents {
  return cartTotalCents(d, f ? r : 0);
}
```

## Refactorizaciones que ayudan

- [Renombrar variable](../renombrar-variable/): la corrección de todos los días para las variables locales y los parámetros. Con un lenguaje tipado y el comando de renombrar de un IDE, casi no tiene riesgo.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra funciones y métodos, y cambia la forma de sus parámetros cuando el cambio de nombre revela que las entradas también estaban mal. Usa su mecánica de migración para las API publicadas.
- [Renombrar campo](../renombrar-campo/): renombra campos en registros y clases. Más difícil que un renombramiento local cuando el campo se persiste o se serializa, porque el nombre antiguo sigue vivo en las bases de datos y en las cargas útiles JSON.
- [Extraer función](../extraer-función/): cuando un bloque de código necesita un comentario que lo explique, extráelo y deja que el nombre de la función cargue la explicación.
- [Extraer variable](../extraer-variable/): le da un nombre a una subexpresión como `x.q * x.p`.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): convierte `0.9` y `2` en constantes con nombre (ver [Número mágico](../número-mágico/)).
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): cuando un nombre sigue necesitando un sufijo de unidad, un tipo pequeño puede cargar el significado en su lugar.

Un enfoque práctico es «naming as a process» (poner nombres como un proceso), una frase que Arlo Belshee usó para una serie de artículos sobre el tema: no necesitas el nombre perfecto en un solo paso. Pasa de un nombre sin sentido a uno honesto («`doesTaxAndDiscountAndRounding`»), y después divide la función hasta que cada pieza tenga un nombre que sea a la vez honesto y corto.

## Cuándo usarlo

Tolerar un nombre corto o escueto es razonable en estas situaciones:

- Alcances muy pequeños, donde la definición y cada uso caben en una pantalla: `i` en un bucle de tres líneas, `a` y `b` en un comparador, `x` y `y` para coordenadas.
- Convenciones fuertes del dominio o del lenguaje, donde el nombre corto es el claro: `id`, `url`, `db`, `ctx` para el contexto de una solicitud, `T` para un parámetro de tipo genérico, `err` en un bloque `catch`.
- Código matemático o científico que refleja una fórmula publicada, donde `mu`, `sigma` y `n` coinciden con el artículo con el que el lector está comparando. Cita la fórmula en un comentario.
- Spikes desechables y notebooks exploratorios que se van a borrar, siempre que de verdad se borren.
- Código generado, donde corriges el generador, no su salida.

## Cuándo no usarlo

Renombra, y no lo pospongas, en estas situaciones:

- El identificador se exporta, aparece en una API pública o cruza una frontera de módulo. Sus lectores no tienen el contexto que lo rodea.
- El nombre contiene una unidad o un significado que está mal o que falta, y el valor es dinero, tiempo o una cantidad que se podría confundir (céntimos contra dólares, segundos contra milisegundos, UTC contra hora local).
- El nombre miente sobre el comportamiento, por ejemplo un «get» que escribe o un «is» que tiene efectos secundarios.
- Tuviste que leer la implementación para entender el punto de llamada, o estás a punto de escribir un comentario que explique qué significa el nombre.
- Dos nombres se refieren a un concepto (`customer`, `client`, `account`), o un nombre se refiere a dos conceptos. Alinéalos con el vocabulario del dominio del equipo.
- Ya estás cambiando el código. Renombrar sobre la marcha es el momento más barato, y es el espíritu de la [Regla del Boy Scout](../regla-del-boy-scout/).

## Patrones relacionados

- [Número mágico](../número-mágico/): un primo cercano del nombre misterioso, donde un valor literal no tiene ningún nombre.
- [Comentarios](../comentarios/): los comentarios que explican qué significa un identificador a menudo son un desodorante para este olor; un mejor nombre elimina la necesidad.
- [Argumento bandera](../argumento-bandera/): los parámetros booleanos son misteriosos en cada punto de llamada, incluso cuando el parámetro mismo tiene un buen nombre.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): nombres como `amountCents` son un paso adelante; un tipo `Money` suele ser el paso siguiente.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): la práctica del diseño guiado por el dominio que le da a un equipo un vocabulario compartido para los nombres.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): el principio de diseño de que los nombres deberían describir el efecto y el propósito, no el mecanismo.
- [Función larga](../función-larga/): una función difícil de nombrar a menudo está haciendo demasiado.
- [Renombrar variable](../renombrar-variable/) y [Cambiar declaración de función](../cambiar-declaración-de-función/): las principales refactorizaciones que eliminan el olor.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «CodeSmell», martinfowler.com, 2006. <https://martinfowler.com/bliki/CodeSmell.html>
- Martin Fowler, «TwoHardThings», martinfowler.com. <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 2, «Meaningful Names».
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004.
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021. <https://www.manning.com/books/the-programmers-brain>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Wikipedia, «Naming convention (programming)». <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
