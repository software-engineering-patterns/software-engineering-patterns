---
title: Función larga
slug: función-larga
category: code-smells
kind: code-smell
summary: Una función que hace tantas cosas, con tantos niveles de detalle, que no puedes ver lo que hace sin leer cada línea.
aliases:
  - Método largo
  - Long Function
  - Long Method
tags:
  - readability
  - refactoring
  - maintainability
  - complexity
related:
  - extraer-función
  - dividir-fase
  - descomponer-condicional
  - reemplazar-temporal-con-consulta
  - reemplazar-función-con-comando
  - clase-grande
  - código-en-flecha
  - complejidad-condicional
---
# Función larga

## Resumen

Una función larga mete muchos pasos, decisiones y niveles de detalle en un solo cuerpo. Para saber qué hace, tienes que leerla completa; para cambiar un paso, tienes que entender cómo interactúa con los demás mediante variables locales compartidas. La primera edición de *Refactoring* llamaba a este olor «Long Method» (método largo); la segunda edición lo renombró «Long Function» para cubrir cualquier cosa invocable. El consejo de Fowler no es «mantén las funciones por debajo de N líneas» sino «separa la intención de la implementación»: cada vez que sientas la necesidad de explicar qué hace un bloque, pon ese bloque en una función con el nombre de la explicación.

## Síntomas

- Tienes que hacer scroll para ver toda la función, o colapsas regiones en tu editor para navegarla.
- Los comentarios funcionan como encabezados de sección: `// validate`, `// compute totals`, `// send email`.
- Muchas variables locales se declaran arriba y se reasignan a lo largo de toda la función.
- Anidamiento profundo de condicionales y bucles, a menudo con sentencias `continue` y `break` anticipadas.
- El nombre de la función es vago (`process`, `handle`, `run`) porque ningún nombre preciso podría cubrir todo lo que hace.
- Las pruebas de la función necesitan una preparación elaborada y muchos casos, y aun así se les escapan ramas.
- Los conflictos de merge se concentran en esta función, porque cada funcionalidad la toca.
- Los linters se quejan: alta [complejidad ciclomática](https://en.wikipedia.org/wiki/Cyclomatic_complexity), o se disparan reglas como `max-lines-per-function` y `complexity` de ESLint.

## Por qué perjudica

La longitud en sí es un indicador indirecto. Lo que perjudica es lo que la longitud suele traer consigo.

- **Niveles de abstracción mezclados.** La función pasa de «reserva existencias para el pedido» a «construye la cadena SQL para la fila 3» en líneas consecutivas. Tu cerebro tiene que cambiar de zoom constantemente, y pierdes la historia general.
- **Variables locales mutables compartidas.** Una variable asignada en la línea 12, modificada en la línea 40 y leída en la línea 85 es una dependencia invisible entre tres partes de la función. No puedes cambiar con seguridad ninguna de ellas sin rastrear las otras.
- **Difícil de probar.** No puedes probar el paso de precios sin preparar también la validación, el inventario, el pago y el correo. Así que la gente prueba menos, o prueba solo por rutas lentas de extremo a extremo.
- **Difícil de reutilizar.** El cálculo de impuestos enterrado a la mitad no se puede llamar desde ningún otro lugar, así que se copia (ver [Código duplicado](../código-duplicado/)).
- **Imán de cambios.** Como todo vive en un solo lugar, cada cambio va ahí, y la función sigue creciendo. Las funciones largas rara vez se acortan solas.
- **Malos nombres.** Una función que hace seis cosas no puede tener un nombre corto y preciso, así que termina con uno vago ([Nombre misterioso](../nombre-misterioso/)).

Las funciones pequeñas también tienen un coste: tienes que saltar a sus definiciones. El argumento de Fowler en su artículo «FunctionLength» es que con buenos nombres rara vez necesitas hacerlo, porque el nombre te dice qué hace el cuerpo. Eso solo funciona si los nombres son buenos.

## Causas

- **Añadir es más fácil que reestructurar.** Llega un requisito nuevo; el lugar más fácil para ponerlo son unas cuantas líneas más en la función que ya gestiona el flujo. Repite durante dos años.
- **Hábitos procedimentales.** El código escrito como un script de arriba abajo, como en un [Guion de transacción](../guion-de-transacción/), tiende a crecer de forma lineal con el número de reglas de negocio.
- **Preocupación por el rendimiento.** Algunos desarrolladores evitan las llamadas por miedo a la sobrecarga. En los entornos de ejecución modernos, el coste de una llamada a función es despreciable para casi todo el código de negocio.
- **Miedo a romper cosas.** Sin pruebas, extraer una función parece arriesgado, así que la gente añade a lo que ya está.
- **Estado local compartido.** Cuando muchos pasos leen y escriben las mismas variables locales, extraer cualquier paso significa pasar muchos parámetros, lo que parece peor que dejarlo como está. Esto tiene solución (ver las refactorizaciones de abajo), pero es un disuasivo real.

## Ejemplo

Aquí está un gestor de colocación de pedidos de un pequeño backend de comercio electrónico. No es extremo según los estándares de la industria, y ese es el punto: funciones como esta están en todas partes.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  // validate
  if (req.lines.length === 0) return { ok: false, error: "Cart is empty" };
  for (const line of req.lines) {
    if (line.quantity <= 0 || !Number.isInteger(line.quantity)) {
      return { ok: false, error: "Invalid quantity for " + line.sku };
    }
  }
  const customer = await deps.customers.findById(req.customerId);
  if (!customer) return { ok: false, error: "Unknown customer" };

  // price
  let subtotal = 0;
  for (const line of req.lines) {
    const product = await deps.catalog.findBySku(line.sku);
    if (!product) return { ok: false, error: "Unknown product " + line.sku };
    let price = product.priceCents;
    if (customer.tier === "member" && product.memberDiscountEligible) {
      price = Math.round(price * 0.9);
    }
    subtotal += price * line.quantity;
  }
  let shipping = subtotal >= 7500 ? 0 : 499;
  if (req.shippingAddress.country !== "US") shipping += 1500;
  const tax = Math.round(subtotal * (await deps.tax.rateFor(req.shippingAddress)));
  const total = subtotal + shipping + tax;

  // reserve stock
  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  // charge
  const charge = await deps.payments.charge(customer.paymentMethodId, total);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    return { ok: false, error: "Payment declined" };
  }

  // persist and notify
  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, subtotal, shipping, tax, total, chargeId: charge.id });
  await deps.email.send(customer.email, "Your order " + order.id, "Thanks! Total: $" + (total / 100).toFixed(2));
  return { ok: true, orderId: order.id };
}
```

Los comentarios lo delatan: cada uno es un nombre de función esperando a nacer. La sección de precios además obtiene cada producto dentro del bucle y calcula el envío y los impuestos en línea, así que nadie puede probar los precios sin simular seis dependencias. Aquí está el mismo comportamiento después de aplicar [Extraer función](../extraer-función/) a cada bloque comentado y [Dividir fase](../dividir-fase/) para separar los precios puros de los efectos secundarios.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  const validation = await validateRequest(req, deps);
  if (!validation.ok) return validation;
  const { customer, products } = validation;

  const taxRate = await deps.tax.rateFor(req.shippingAddress);
  const pricing = priceOrder(req.lines, products, customer, req.shippingAddress, taxRate);

  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  const charge = await chargeOrRelease(customer, pricing.totalCents, reservation.id, deps);
  if (!charge.ok) return { ok: false, error: "Payment declined" };

  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, ...pricing, chargeId: charge.id });
  await sendConfirmation(customer, order.id, pricing.totalCents, deps);
  return { ok: true, orderId: order.id };
}

// Pure: no I/O, easy to test exhaustively.
export function priceOrder(
  lines: readonly OrderLine[],
  products: ReadonlyMap<string, Product>,
  customer: Customer,
  address: Address,
  taxRate: number,
): Pricing {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + unitPriceCents(products.get(line.sku)!, customer) * line.quantity,
    0,
  );
  const shippingCents = shippingFeeCents(subtotalCents, address);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
}

function unitPriceCents(product: Product, customer: Customer): number {
  const discounted = customer.tier === "member" && product.memberDiscountEligible;
  return discounted ? Math.round(product.priceCents * 0.9) : product.priceCents;
}

function shippingFeeCents(subtotalCents: number, address: Address): number {
  const base = subtotalCents >= 7500 ? 0 : 499;
  return address.country === "US" ? base : base + 1500;
}
```

La función de nivel superior ahora se lee como una lista de pasos en un solo nivel de abstracción. `priceOrder` es una [Función pura](../función-pura/) que puedes probar con objetos simples en unos cuantos milisegundos, y el paso de validación devuelve los productos cargados, así que los precios ya no hacen E/S dentro de un bucle. Las funciones auxiliares `validateRequest`, `chargeOrRelease` y `sendConfirmation` se extraen de la misma forma y no se muestran. La aserción de no nulo en `priceOrder` es segura porque la validación ya confirmó que cada SKU existe; si ese acoplamiento te molesta, haz que la validación devuelva en su lugar una estructura tipada de «línea con precio».

La versión refactorizada no es más corta en total. Es más larga, porque cada función tiene una firma. La ganancia es que cada pieza se puede leer, nombrar, probar y cambiar por sí sola.

## Refactorizaciones que ayudan

- [Extraer función](../extraer-función/): el caballo de batalla. En *Refactoring*, Fowler señala que casi siempre, acortar una función significa aplicar esta única refactorización. Busca comentarios, cuerpos de bucles y ramas condicionales como candidatos.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): convierte las variables temporales en funciones pequeñas, lo que elimina las variables locales compartidas que hacen incómoda la extracción.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/) y [Preservar el objeto completo](../preservar-el-objeto-completo/): reducen las listas de parámetros que la extracción crearía de otro modo.
- [Reemplazar función con comando](../reemplazar-función-con-comando/): cuando las variables locales están tan enredadas que la extracción no es práctica, convierte la función en un objeto cuyos campos guardan las variables locales, y después extrae métodos con libertad.
- [Descomponer condicional](../descomponer-condicional/): extrae la condición y cada rama de un `if` complejo a funciones con nombre.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cuando un `switch` largo selecciona el comportamiento por tipo.
- [Dividir bucle](../dividir-bucle/): un bucle que hace dos cosas se convierte en dos bucles, y cada uno se puede extraer después.
- [Dividir fase](../dividir-fase/): separa un cálculo en etapas, como «reúne datos, después calcula, después actúa», que se comunican mediante una estructura de datos intermedia.

## Cuándo usarlo

Tolerar una función larga es razonable cuando:

- La función es una secuencia plana y lineal de sentencias simples en un solo nivel de abstracción, como un constructor de configuración, un script de migración o una tabla de rutas. Dividirla solo dispersaría una lista.
- Implementa un algoritmo muy conocido cuya forma publicada es un solo procedimiento, y dividirla oscurecería la correspondencia con la referencia.
- Es un bucle interno caliente donde el perfilado demostró que la estructura importa. Esto es raro en el código de negocio y debería respaldarse con mediciones.
- Un `switch` grande mapea muchos casos uno a uno con resultados simples, y el mapeo es la forma más clara.
- Es una prueba que recorre un escenario largo paso a paso, y cada paso es legible.

*A Philosophy of Software Design* de John Ousterhout es un contrapeso útil: advierte contra dividir las funciones tan finamente que cada pieza sea superficial y quien lee tenga que montar la lógica a través de muchas funciones diminutas. Apunta a funciones que cada una esconda una cantidad significativa de complejidad detrás de un nombre simple.

## Cuándo no usarlo

Divídela cuando:

- Necesitas comentarios para explicar qué hacen las secciones de la función.
- La función mezcla niveles de abstracción, por ejemplo decisiones de negocio junto al formato de cadenas o al SQL.
- Distintas secciones cambian por razones distintas, o distintas personas siguen editando distintas partes de ella.
- No puedes probar una parte sin preparar todas las demás.
- El anidamiento es lo bastante profundo para producir [Código en flecha](../código-en-flecha/), o la lógica condicional se ha hecho difícil de seguir ([Complejidad condicional](../complejidad-condicional/)).
- Estás a punto de añadirle un paso más. Extrae primero, y después añade.

## Patrones relacionados

- [Clase grande](../clase-grande/) y [Objeto dios](../objeto-dios/): el mismo problema un nivel más arriba, una clase que hace demasiado en lugar de una función.
- [Código en flecha](../código-en-flecha/): condicionales profundamente anidados, una forma común dentro de las funciones largas.
- [Complejidad condicional](../complejidad-condicional/): lógica de ramificación que crece hasta dominar una función.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): extraer funciones de forma ingenua crea listas de parámetros largas; los dos olores a menudo se corrigen juntos.
- [Nombre misterioso](../nombre-misterioso/): las funciones largas tienden a tener nombres vagos porque ningún nombre preciso les encaja.
- [Guion de transacción](../guion-de-transacción/): un patrón legítimo que, si se descuida, tiende a producir funciones largas.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): la estructura hacia la que se mueve el ejemplo refactorizado, con el cálculo puro separado de la E/S.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «FunctionLength», martinfowler.com, 2016. <https://martinfowler.com/bliki/FunctionLength.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 3, «Functions».
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004.
- Thomas J. McCabe, «A Complexity Measure», *IEEE Transactions on Software Engineering*, 1976. El origen de la complejidad ciclomática.
- ESLint, regla «max-lines-per-function». <https://eslint.org/docs/latest/rules/max-lines-per-function>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
