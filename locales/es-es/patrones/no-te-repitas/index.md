---
title: No te repitas
slug: no-te-repitas
category: principles
kind: principle
summary: Dale a cada pieza de conocimiento de un sistema un solo hogar autorizado, y deriva todo lo demás de él, para que un cambio en el conocimiento sea un cambio en un solo lugar.
aliases:
  - DRY
  - Única fuente de verdad
  - Una vez y solo una vez
  - Don't Repeat Yourself
  - Single source of truth
  - Once and only once
tags:
  - duplication
  - maintainability
  - knowledge
  - refactoring
related:
  - código-duplicado
  - programación-de-copiar-y-pegar
  - regla-de-tres
  - principio-de-responsabilidad-única
  - cirugía-de-escopeta
  - extraer-función
  - parametrizar-función
  - no-vas-a-necesitarlo
---
# No te repitas

## Resumen

No te repitas (DRY, por sus siglas en inglés) dice que cada pieza de conocimiento de un sistema, como una regla de negocio, un límite, un formato de datos o un mapeo, debería escribirse en exactamente un lugar. Todo lo que necesita ese conocimiento debería referirse a él o generarse a partir de él. Cuando la regla cambia, cambias una sola cosa, y nada puede quedarse atrás desactualizado. DRY trata del conocimiento, no de las líneas de código que resultan parecerse.

## Enunciado

Andy Hunt y Dave Thomas definieron el principio en *The Pragmatic Programmer* (1999):

> Cada pieza de conocimiento debe tener una representación única, inequívoca y autorizada dentro de un sistema.

Al contrario a veces se le llama en broma WET: «write everything twice» («escribe todo dos veces») o «we enjoy typing» («nos encanta teclear»).

## Origen

Hunt y Thomas introdujeron DRY en la sección «The Evils of Duplication» de *The Pragmatic Programmer*. Lo aplicaron mucho más allá del código fuente: a los esquemas de bases de datos, los scripts de compilación, la documentación, los planes de prueba y la configuración. También clasificaron en cuatro tipos las formas en que se cuela la duplicación: impuesta, inadvertida, impaciente y entre desarrolladores.

La idea tuvo antecesores. La [normalización de bases de datos](https://en.wikipedia.org/wiki/Database_normalization), formalizada por Edgar F. Codd a principios de los setenta, es DRY para los datos almacenados: guarda cada hecho una sola vez para que las actualizaciones no puedan dejar a la base de datos contradiciéndose. En Extreme Programming, la regla «Once and Only Once» («una vez y solo una vez») de Kent Beck pedía que cada idea se expresara una sola vez en el código, y «sin duplicación» es una de sus cuatro reglas del diseño simple.

En la edición del 20.º aniversario (2019), Hunt y Thomas señalaron que muchos lectores habían entendido DRY como «no copies y pegues líneas de código», y subrayaron que DRY trata de la duplicación de conocimiento y de intención. Dos fragmentos de apariencia idéntica que codifican decisiones distintas no son una violación de DRY; una decisión repartida entre el código, una restricción de base de datos y un documento sí lo es.

## Explicación

El coste del conocimiento duplicado aparece en el momento de cambiar. Una regla copiada en cuatro lugares tiene que encontrarse y actualizarse en cuatro lugares, por alguien que sabe que son cuatro. Si se te pasa una, el sistema no está de acuerdo consigo mismo: el carrito dice que el envío es gratis y la factura lo cobra. Estos errores son difíciles de encontrar porque cada copia parece correcta por sí sola. El code smell de esto es la [Cirugía de escopeta](../cirugía-de-escopeta/), donde un cambio conceptual requiere ediciones en muchos archivos.

Los cuatro tipos de duplicación de Hunt y Thomas siguen siendo una lista de verificación útil:

- **Duplicación impuesta.** El entorno parece exigirla: la misma regla en el navegador para dar retroalimentación instantánea y en el servidor por seguridad, o la misma estructura en un esquema de base de datos y en los tipos de la aplicación.
- **Duplicación inadvertida.** Nadie lo nota: un campo `total` almacenado junto a las partidas a partir de las que se calcula, o una constante redefinida en dos módulos.
- **Duplicación impaciente.** Copiar es más rápido hoy; ver [Programación de copiar y pegar](../programación-de-copiar-y-pegar/).
- **Duplicación entre desarrolladores.** Dos equipos resuelven el mismo problema de forma independiente, y cada uno escribe su propio formato de moneda o su propia validación de direcciones.

Los remedios son igual de reconocibles. Extrae el conocimiento a una función, un tipo o una constante, y llámalo desde cada lugar que lo necesite. Cuando el conocimiento debe aparecer en varias formas (un tipo de TypeScript, un JSON Schema para la API, una restricción SQL, un texto de ayuda), elige una forma autorizada y genera las demás, con un generador de código o en tiempo de ejecución. Cuando la duplicación está en los datos, guarda el hecho una vez y calcula los valores derivados.

La parte difícil es distinguir la duplicación de conocimiento de la similitud coincidental. Dos funciones que verifican `length >= 8`, una para contraseñas y otra para códigos de producto, parecen idénticas y representan decisiones distintas tomadas por personas distintas. Fusionarlas crea un acoplamiento que no existía: cuando seguridad sube el mínimo de las contraseñas a 12, los códigos de producto también cambian. Esta es la trampa que describe Sandi Metz en «The Wrong Abstraction» (2016), donde sostiene que la duplicación es mucho más barata que la abstracción equivocada. El [Principio de responsabilidad única](../principio-de-responsabilidad-única/) da la prueba: si las dos copias cambiarían por razones distintas, son conocimiento distinto, y deberían quedarse separadas.

## Ejemplo

Una tienda en línea ofrece envío gratis por encima de un umbral y limita cada pedido a una cantidad máxima por artículo. En un año, este conocimiento se ha dispersado.

```typescript
// cart-banner.ts (storefront)
export function shippingBanner(subtotalCents: number): string {
  const remaining = 50_00 - subtotalCents;
  return remaining > 0 ? `Add $${(remaining / 100).toFixed(2)} for free shipping` : "You get free shipping!";
}

// checkout-handler.ts (API)
export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= 5000) return 0;
  return weightGrams > 2000 ? 1299 : 599;
}

export function validateQuantity(quantity: number): string | null {
  return quantity >= 1 && quantity <= 10 ? null : "Quantity must be between 1 and 10";
}

// add-to-cart-form.ts (storefront)
export const MAX_QTY = 10;

// order-confirmation-email.ts (notifications)
export const footer = "Free shipping on orders over $50. Limit 10 per item.";
```

Marketing sube el umbral a 75 USD para las fiestas. Alguien actualiza el manejador y el banner, se le pasa el pie del correo, y la cola de atención al cliente se llena de «tu correo prometía envío gratis». El límite de cantidad tiene el mismo problema, con el giro adicional de que `5000` y `50_00` ni siquiera se parecen cuando buscas.

La corrección es darle a la política un solo hogar autorizado, y derivar el resto de él.

```typescript
// shipping-policy.ts: the single source of truth for these rules.
export const shippingPolicy = {
  freeShippingThresholdCents: 75_00,
  maxQuantityPerItem: 10,
  rates: [
    { upToGrams: 2_000, priceCents: 5_99 },
    { upToGrams: Number.POSITIVE_INFINITY, priceCents: 12_99 },
  ],
} as const;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function shippingCents(subtotalCents: number, weightGrams: number): number {
  if (subtotalCents >= shippingPolicy.freeShippingThresholdCents) return 0;
  const rate = shippingPolicy.rates.find((r) => weightGrams <= r.upToGrams);
  return rate?.priceCents ?? shippingPolicy.rates[shippingPolicy.rates.length - 1].priceCents;
}

export function amountUntilFreeShippingCents(subtotalCents: number): number {
  return Math.max(0, shippingPolicy.freeShippingThresholdCents - subtotalCents);
}

export function validateQuantity(quantity: number): string | null {
  const max = shippingPolicy.maxQuantityPerItem;
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= max
    ? null
    : `Quantity must be between 1 and ${max}`;
}

export function policySummary(): string {
  return `Free shipping on orders over ${usd.format(shippingPolicy.freeShippingThresholdCents / 100)}. ` +
    `Limit ${shippingPolicy.maxQuantityPerItem} per item.`;
}
```

Cada consumidor ahora le pregunta a la política en lugar de volver a enunciarla.

```typescript
// cart-banner.ts
export function shippingBanner(subtotalCents: number): string {
  const remaining = amountUntilFreeShippingCents(subtotalCents);
  return remaining > 0
    ? `Add ${usd.format(remaining / 100)} for free shipping`
    : "You get free shipping!";
}

// The browser and the server run the same validateQuantity, from a shared package.
const problem = validateQuantity(12);            // "Quantity must be between 1 and 10"
const footer = policySummary();                  // "Free shipping on orders over $75.00. Limit 10 per item."
const cost = shippingCents(60_00, 2_500);        // 1299
console.log(problem, footer, cost, shippingBanner(60_00));
```

Para la base de datos, generarías la restricción de verificación (`CHECK (quantity BETWEEN 1 AND 10)`) a partir de la misma política en un script de migración, o decidirías deliberadamente que la restricción de la base de datos es la autoridad y leerías el límite de ella al arrancar. De cualquier forma, una forma es la fuente y las demás se derivan.

Ahora el contraejemplo. En otra parte de la base de código:

```typescript
// Security decided this. It will change when the security policy changes.
export const isAcceptablePassword = (p: string) => p.length >= 10;

// The warehouse decided this. It will change when the barcode format changes.
export const isValidBinCode = (c: string) => c.length >= 10;
```

Estos parecen duplicación y no lo son. Fusionarlos en `hasMinimumLength10` haría que las reglas de códigos de barras del almacén dependieran de la política de contraseñas de seguridad. DRY los deja en paz.

## Cuándo usarlo

- La misma regla de negocio, el mismo límite o el mismo cálculo aparece en más de un módulo, servicio o lenguaje.
- Un cambio conceptual requiere con regularidad ediciones en varios archivos, y los errores vienen de los que se pasaron por alto.
- La misma estructura se describe a mano en varias formas: tipos de la aplicación, esquemas de la API, DDL de la base de datos, documentación.
- Los datos derivados (totales, recuentos, estados) se guardan junto a los datos de los que se derivan, sin un mecanismo para mantenerlos consistentes.
- Dos equipos han escrito de forma independiente la misma lógica de integración, formato o validación.

## Cuándo no usarlo

- El código similar codifica decisiones distintas que cambiarán por razones distintas. Conserva las copias.
- Has visto el patrón solo dos veces y no estás seguro de qué varía. Espera a la tercera aparición; ver la [Regla de tres](../regla-de-tres/).
- Eliminar la duplicación acoplaría servicios que se despliegan de forma independiente mediante una biblioteca compartida, de modo que cada cambio requiera publicaciones coordinadas. Un poco de duplicación entre las fronteras de los servicios a menudo es más barata.
- Las pruebas: una prueba que escribe sus valores esperados de forma explícita es más fácil de leer que una que los calcula con la lógica de producción que se supone que verifica.
- Los datos desnormalizados que se mantienen a propósito por rendimiento, con un dueño claro y un mecanismo (eventos, vistas materializadas, trabajos programados) para mantenerlos sincronizados.

## Cómo aplicar el principio

1. **Pregunta cuál es el conocimiento.** Antes de extraer nada, enuncia la regla en una frase: «los pedidos por encima del umbral se envían gratis». Si no puedes, la duplicación puede ser coincidental.
2. **Elige la forma autorizada.** Una constante, una función, un tipo, un esquema, una entrada de configuración o una tabla de base de datos. Elige la que puedan leer directamente los consumidores más importantes.
3. **Deriva el resto.** Llama a la función, importa el tipo, genera el esquema o renderiza la documentación a partir de la fuente. Los artefactos generados deberían marcarse como generados y nunca editarse a mano.
4. **Usa refactorizaciones.** [Extraer función](../extraer-función/), [Parametrizar función](../parametrizar-función/), [Reemplazar literal mágico](../reemplazar-literal-mágico/) y [Subir método](../subir-método/) cubren la mayoría de los casos a nivel de código.
5. **Cuida las fronteras.** Dentro de una unidad desplegable, comparte con libertad. Entre servicios, prefiere compartir un contrato publicado (un esquema o una API) a compartir código de implementación.
6. **Vuelve a revisar cuando las copias empiecen a divergir.** Si una función compartida gana banderas y condicionales para servir a sus distintos llamadores, probablemente sea la abstracción equivocada. Intégrala de vuelta en los llamadores y deja que cada uno evolucione.

## Mal uso y límites

- **Fusionar coincidencias.** El error más común, como en el ejemplo de las contraseñas y los códigos de ubicación. Produce abstracciones con parámetros booleanos y banderas de modo, y cada cambio arriesga romper a un llamador sin relación.
- **Abstracción prematura.** Extraer un auxiliar genérico después de ver dos líneas parecidas fija una suposición sobre qué varía. La duplicación es más fácil de eliminar después que una abstracción equivocada.
- **Bibliotecas compartidas de más.** Un paquete «común» de toda la empresa del que todo depende convierte cada cambio en un problema de coordinación. Esta es una forma de acoplamiento que DRY nunca pretendió fomentar.
- **Indirección ilegible.** Reemplazar un bloque claro de tres líneas repetido con una llamada a un mini-framework configurable puede hacer el código más difícil de entender. La claridad también es una meta.
- **Ignorar la duplicación fuera del código.** DRY se aplica a la documentación, la configuración y los datos. Un runbook que vuelve a enunciar los tiempos de espera del archivo de configuración se desactualizará igual que el código duplicado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un cambio en el conocimiento es un cambio en un solo lugar | Crea acoplamiento entre cada consumidor y la fuente compartida |
| Elimina las inconsistencias entre copias | Las abstracciones equivocadas son caras de deshacer |
| Una base de código más pequeña con una intención más clara | La indirección puede hacer más difícil de seguir el código simple |
| Las reglas se vuelven fáciles de encontrar y de probar en un solo lugar | Compartir entre servicios obliga a publicaciones coordinadas |
| Los artefactos generados se mantienen sincronizados automáticamente | La generación de código agrega pasos de compilación y herramientas |

La tensión central está entre la consistencia y la independencia. Eliminar el conocimiento duplicado garantiza que todos estén de acuerdo, y hace que todos dependan de la misma fuente. Eso es exactamente lo correcto para una regla de negocio usada en cuatro lugares, y exactamente lo incorrecto para dos reglas distintas que hoy se parecen. Pregunta si las copias cambiarían juntas, por la misma razón, decididas por las mismas personas. Si es así, dale al conocimiento un solo hogar. Si no, la duplicación te está protegiendo.

## Patrones relacionados

- [Código duplicado](../código-duplicado/): el code smell que a menudo, aunque no siempre, señala una violación de DRY.
- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): el antipatrón que produce la mayor parte de la duplicación accidental.
- [Regla de tres](../regla-de-tres/): una heurística sobre cuándo eliminar la duplicación, que protege contra la abstracción prematura.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): la prueba de si dos piezas parecidas son el mismo conocimiento; actores distintos significan conocimiento distinto.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el síntoma del conocimiento disperso en muchos lugares.
- [Extraer función](../extraer-función/) y [Parametrizar función](../parametrizar-función/): las principales refactorizaciones para consolidar la lógica duplicada.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): un contrapeso contra construir abstracciones generales para una duplicación que quizá nunca se repita.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): DRY aplicado a los formatos de mensajes entre sistemas integrados.

## Referencias y lecturas adicionales

- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. El enunciado original de DRY.
- David Thomas y Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, edición del 20.º aniversario, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999.
- Martin Fowler, «BeckDesignRules», martinfowler.com. <https://martinfowler.com/bliki/BeckDesignRules.html>
- Sandi Metz, «The Wrong Abstraction», 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Duplicated Code y Shotgun Surgery. <https://martinfowler.com/books/refactoring.html>
- E. F. Codd, «A Relational Model of Data for Large Shared Data Banks», *Communications of the ACM* 13(6), 1970. <https://doi.org/10.1145/362384.362685>
- Microsoft, «Architectural principles», guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia, «Don't repeat yourself». <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
- Wikipedia, «Single source of truth». <https://en.wikipedia.org/wiki/Single_source_of_truth>
