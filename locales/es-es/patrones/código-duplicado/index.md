---
title: Código duplicado
slug: código-duplicado
category: code-smells
kind: code-smell
summary: La misma lógica, o el mismo conocimiento, aparece en más de un lugar, así que cada cambio se tiene que encontrar y hacer de forma consistente en todos ellos.
aliases:
  - Código repetido
  - Clones de código
  - Duplicated Code
  - Duplicate Code
  - Code Clones
tags:
  - maintainability
  - refactoring
  - dry
  - code-quality
related:
  - programación-de-copiar-y-pegar
  - no-te-repitas
  - regla-de-tres
  - extraer-función
  - subir-método
  - parametrizar-función
  - cirugía-de-escopeta
  - reemplazar-código-en-línea-con-llamada-a-función
---
# Código duplicado

## Resumen

El [código duplicado](https://en.wikipedia.org/wiki/Duplicate_code) es la misma estructura, o la misma regla de negocio, escrita en dos o más lugares. Cada copia se tiene que leer y entender por separado, y cuando la regla cambia, cada copia tiene que cambiar de la misma forma. En *Refactoring*, Martin Fowler y Kent Beck lo ponen cerca de la cima de su lista de olores: si ves la misma estructura de código en más de un lugar, tu programa va a estar mejor si encuentras una forma de unificarlas. La parte sutil es distinguir la duplicación real (una pieza de conocimiento escrita dos veces) de la similitud por coincidencia (dos piezas de conocimiento que hoy se parecen por casualidad).

## Síntomas

- Dos funciones, o dos ramas de una función, con la misma secuencia de sentencias y pequeñas diferencias en los nombres o los literales.
- Una corrección de bug que se tiene que aplicar en varios lugares, y un informe de bug posterior que resulta ser «lo arreglamos en un lugar pero no en el otro».
- Dos números que siempre deberían coincidir (una cotización y una factura, una vista previa y una confirmación) y que de vez en cuando no coinciden.
- Clases hermanas con métodos casi idénticos.
- La misma regla de validación implementada en el frontend, en el gestor de la API y en un trabajo por lotes, cada una de forma un poco distinta.
- Resultados de búsqueda de un término de negocio (un umbral, una comisión, un estado) que devuelven la misma constante en muchos archivos.
- Un detector de clones como jscpd, o el informe de duplicación de una herramienta de análisis estático, señala los mismos bloques una y otra vez.

## Por qué perjudica

La duplicación multiplica el coste de cada cambio a la lógica duplicada. Ese es el coste obvio, y es real, pero no es el peor.

El peor coste es la **divergencia**. Las copias se desvían. Una copia recibe una corrección de bug, otra recibe un caso límite nuevo, una tercera se queda igual. Después de un año, las copias difieren de formas que nadie quiso, y nadie puede decir qué diferencias son deliberadas. Quienes leen ahora tienen que comparar las copias línea por línea para averiguar si la diferencia entre `>=` y `>` en dos cálculos de envío es una regla de negocio o un accidente.

La duplicación también **esconde conceptos**. Si «cómo calculamos una tarifa de envío» está escrito en línea en tres lugares, la base de código no tiene nada que se llame la política de tarifas de envío. No hay un lugar donde poner sus pruebas, ni donde documentarla, ni un nombre que buscar, ni un dueño obvio. Juntar las copias a menudo revela un concepto para el que los expertos del dominio ya tenían una palabra.

Por último, la duplicación **infla la base de código**, lo que ralentiza todo: leer, revisar, buscar, probar y compilar.

## Causas

- **Copiar y pegar bajo presión de tiempo.** La forma más rápida de obtener una segunda funcionalidad que se parece a la primera es copiar la primera. Ese hábito se describe en el antipatrón de [Programación de copiar y pegar](../programación-de-copiar-y-pegar/); este olor es el código que deja atrás.
- **Desarrollo en paralelo.** Dos personas o dos equipos resuelven el mismo problema al mismo tiempo sin saberlo.
- **Miedo a tocar el código compartido.** Cambiar el original podría romper a sus llamadores existentes, así que el desarrollador lo copia y modifica la copia.
- **Fronteras organizacionales.** Los equipos que no pueden cambiar con facilidad el código de otros vuelven a implementar lo que necesitan. A veces esa es la decisión correcta (ver abajo).
- **Falta de abstracción.** El lenguaje, el framework o la base de código no tiene el concepto que te permitiría expresar la lógica compartida una sola vez, así que la gente la escribe cada vez.
- **Duplicación en capas.** La misma regla aparece en la interfaz de usuario, en el servicio y en la base de datos porque cada capa quiere validar por su cuenta.

## Ejemplo

Una tienda en línea calcula el envío en dos lugares: una vez en el checkout para mostrarle una cotización al cliente, y otra vez en facturación para poner una línea en la factura. El equipo de facturación copió la función del checkout hace un año. Desde entonces, cada lado cambió de forma independiente.

```typescript
// checkout/shipping-quote.ts
export function quoteShippingCents(order: Order): number {
  const weightKg = order.lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
  let fee = 499 + Math.max(0, weightKg - 2) * 125;
  if (order.destination.country !== "US") fee += 1500;
  if (order.subtotalCents >= 7500) fee = 0;
  return Math.round(fee);
}

// billing/invoice-lines.ts
export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  let kg = 0;
  for (const item of invoice.items) kg += item.weightKg * item.quantity;
  let shipping = 499 + Math.max(0, Math.ceil(kg) - 2) * 125;
  if (invoice.shipTo.country !== "US") shipping += 1500;
  if (invoice.subtotalCents > 7500) shipping = 0;
  return { description: "Shipping", amountCents: Math.round(shipping) };
}
```

Fíjate bien y vas a encontrar dos diferencias. Facturación redondea el peso hacia arriba al siguiente kilogramo entero (`Math.ceil`), y facturación exenta del envío solo a los pedidos estrictamente mayores de 75 $, mientras que el checkout lo exenta a partir de exactamente 75 $. Un cliente con un pedido de 75,00 $ ve envío gratis en el checkout y después se le cobra en la factura. Llegan los tickets de soporte.

Ninguna de las dos versiones es obviamente «la correcta». Esto es típico: para cuando la duplicación causa un bug visible, el primer trabajo es preguntarle al negocio qué regla es la correcta. Supón que la respuesta es «redondea el peso hacia arriba, y a partir de 75 $ el envío es gratis». La corrección es expresar esa regla una sola vez, como una función pura sobre los hechos que necesita, y hacer que ambos llamadores la usen.

```typescript
// shipping/shipping-fee-policy.ts
export interface ShipmentFacts {
  totalWeightKg: number;
  destinationCountry: string;
  orderSubtotalCents: number;
}

const BASE_FEE_CENTS = 499;
const INCLUDED_WEIGHT_KG = 2;
const PER_EXTRA_KG_CENTS = 125;
const INTERNATIONAL_SURCHARGE_CENTS = 1500;
const FREE_SHIPPING_THRESHOLD_CENTS = 7500;

export function shippingFeeCents(facts: ShipmentFacts): number {
  if (facts.orderSubtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const billableKg = Math.max(0, Math.ceil(facts.totalWeightKg) - INCLUDED_WEIGHT_KG);
  const surcharge = facts.destinationCountry === "US" ? 0 : INTERNATIONAL_SURCHARGE_CENTS;
  return BASE_FEE_CENTS + billableKg * PER_EXTRA_KG_CENTS + surcharge;
}

export function totalWeightKg(lines: ReadonlyArray<{ weightKg: number; quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
}
```

```typescript
// checkout/shipping-quote.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function quoteShippingCents(order: Order): number {
  return shippingFeeCents({
    totalWeightKg: totalWeightKg(order.lines),
    destinationCountry: order.destination.country,
    orderSubtotalCents: order.subtotalCents,
  });
}

// billing/invoice-lines.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  const amountCents = shippingFeeCents({
    totalWeightKg: totalWeightKg(invoice.items),
    destinationCountry: invoice.shipTo.country,
    orderSubtotalCents: invoice.subtotalCents,
  });
  return { description: "Shipping", amountCents };
}
```

La política ahora tiene un nombre, un hogar y un solo conjunto de pruebas. Fíjate en que la función compartida recibe hechos simples en lugar de un `Order` o un `Invoice`. Eso evita que el checkout y facturación queden acoplados a los modelos de datos del otro; solo dependen del módulo de envíos. Antes de cambiar cada llamador, añade una o dos de tipo [Prueba de caracterización](../prueba-de-caracterización/) para fijar el comportamiento actual, para que el único comportamiento que cambie sea el que el negocio te pidió cambiar.

## Refactorizaciones que ayudan

- [Extraer función](../extraer-función/): el movimiento básico. Saca las sentencias duplicadas a una función y llámala desde cada lugar.
- [Deslizar sentencias](../deslizar-sentencias/): cuando las copias están intercaladas con otro código, primero mueve las líneas duplicadas para que queden juntas y se puedan extraer limpiamente.
- [Parametrizar función](../parametrizar-función/): cuando dos funciones difieren solo en un valor literal (`applyTenPercentDiscount` y `applyFivePercentDiscount`), fusiónalas en una que reciba el valor como parámetro.
- [Reemplazar código en línea con llamada a función](../reemplazar-código-en-línea-con-llamada-a-función/): cuando una biblioteca o una función existente ya hace lo que hace el código en línea, llámala.
- [Subir método](../subir-método/) y [Subir campo](../subir-campo/): cuando las subclases hermanas comparten código, muévelo a la superclase. [Extraer superclase](../extraer-superclase/) crea esa superclase si no existe.
- [Sustituir algoritmo](../sustituir-algoritmo/): cuando dos copias calculan el mismo resultado de formas distintas, elige la más clara y reemplaza la otra.
- [Combinar funciones en transformación](../combinar-funciones-en-transformación/): cuando varios lugares derivan los mismos valores de un registro, calcúlalos una sola vez.

## Cuándo usarlo

Tolerar algo de duplicación es una elección razonable, a veces mejor:

- **Solo hay dos apariciones, y todavía no estás seguro de que sean el mismo concepto.** La [Regla de tres](../regla-de-tres/) sugiere esperar a la tercera copia, cuando la forma de la abstracción real es más clara.
- **La similitud es una coincidencia.** Dos reglas que se parecen pero pertenecen a conceptos de negocio distintos van a cambiar por razones distintas. Una regla de redondeo de impuestos y una regla de redondeo de puntos de fidelización pueden compartir tres líneas hoy y no estar de acuerdo mañana. Fusionarlas crea acoplamiento, no reutilización. El ensayo «The Wrong Abstraction» de Sandi Metz argumenta que la duplicación es mucho más barata que la abstracción equivocada.
- **A través de fronteras de servicios o de equipos.** Compartir una biblioteca entre servicios desplegados de forma independiente acopla sus ciclos de lanzamiento. Duplicar una pequeña pieza de lógica puede ser más barato que coordinar cada cambio.
- **Pruebas.** El código de pruebas prefiere la legibilidad sobre la reutilización. Un poco de preparación repetida que hace legible cada prueba por sí sola a menudo es mejor que una función auxiliar compartida e ingeniosa.
- **Código generado**, donde la fuente de verdad es el generador, no la salida.

## Cuándo no usarlo

Elimina la duplicación cuando:

- Las copias codifican una regla de negocio, una política o un cálculo que debe dar la misma respuesta en todas partes, como precios, comisiones, impuestos, permisos o elegibilidad.
- Ya se corrigió un bug en una copia y no en las otras, o dos salidas que deberían coincidir no coincidieron.
- El código duplicado es relevante para la seguridad (validación de entradas, verificaciones de autorización, escapado). Las copias inconsistentes son la forma en que ocurren las evasiones.
- Llegaste a la tercera copia, o estás a punto de hacerla.
- De todos modos vas a cambiar la lógica. Unifica primero, y después cambia una sola vez.
- Cada cambio a una funcionalidad requiere de forma sistemática la misma edición en otro sitio, que es el olor de la [Cirugía de escopeta](../cirugía-de-escopeta/) creciendo a partir de la duplicación.

## Patrones relacionados

- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): el antipatrón (un hábito de trabajo) que con más frecuencia produce este olor (el código resultante).
- [No te repitas](../no-te-repitas/): el principio detrás de la cura. Trata de que el conocimiento tenga una representación con autoridad, no de que el texto nunca se repita.
- [Regla de tres](../regla-de-tres/): una heurística para decidir cuándo extraer código compartido.
- [Cirugía de escopeta](../cirugía-de-escopeta/): lo que se experimenta al cambiar lógica duplicada.
- [Cambio divergente](../cambio-divergente/): el fallo opuesto, donde demasiada lógica sin relación se fusiona en un solo módulo.
- [Extraer función](../extraer-función/), [Parametrizar función](../parametrizar-función/) y [Subir método](../subir-método/): las principales refactorizaciones que eliminan la duplicación.
- [Generalidad especulativa](../generalidad-especulativa/): lo que obtienes cuando abstraes demasiado pronto, antes de que exista duplicación real.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, edición de aniversario de 20 años, Addison-Wesley, 2019. La fuente del principio DRY.
- Sandi Metz, «The Wrong Abstraction», 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- La regla de tres de Don Roberts, tal como la describe Martin Fowler en *Refactoring*, capítulo 2.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- jscpd, un detector de copiar y pegar para muchos lenguajes. <https://github.com/kucherenko/jscpd>
- Wikipedia, «Duplicate code». <https://en.wikipedia.org/wiki/Duplicate_code>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
