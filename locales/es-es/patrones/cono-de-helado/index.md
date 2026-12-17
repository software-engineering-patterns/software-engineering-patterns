---
title: Cono de helado
slug: cono-de-helado
category: anti-patterns
kind: anti-pattern
summary: Una suite de pruebas con la forma al revés, donde la mayoría de las verificaciones se hacen con pruebas manuales y de extremo a extremo lentas, y con muy pocas pruebas unitarias rápidas debajo.
aliases:
  - Pirámide de pruebas invertida
  - Cono de helado de las pruebas
  - Ice Cream Cone
  - Inverted Test Pyramid
  - Testing Ice-Cream Cone
tags:
  - testing
  - test-automation
  - continuous-integration
  - feedback-loops
related:
  - pirámide-de-pruebas
  - prueba-intermitente
  - prueba-frágil
  - objeto-de-página
  - contratos-dirigidos-por-el-consumidor
  - prueba-hermética
  - doble-de-prueba
  - integración-continua
---
# Cono de helado

## Resumen

El cono de helado es un portafolio de pruebas que es la [Pirámide de pruebas](../pirámide-de-pruebas/) puesta del revés. Una capa delgada de pruebas unitarias está abajo, una franja más ancha de pruebas de integración está encima, una capa gruesa de pruebas automatizadas de navegador está encima de esa, y una gran bola de pruebas manuales corona todo. Cada verificación se ejecuta por el camino más lento, más caro y más frágil disponible, así que la retroalimentación tarda horas, los fallos son difíciles de diagnosticar y el equipo deja de confiar en la suite.

## También conocido como

Pirámide de pruebas invertida, el cono de helado de las pruebas (Testing Ice-Cream Cone). Alister Scott le puso nombre y lo dibujó en su blog WatirMelon en 2012, y añadió la «bola» de pruebas manuales encima de una pirámide invertida. La entrada «Test Pyramid» del bliki de Martin Fowler y «The Practical Test Pyramid» de Ham Vocke usan el término. Otras formas relacionadas de las que puedes oír son el «reloj de arena» (muchas pruebas unitarias y de extremo a extremo, casi ninguna de integración) y el «cupcake», donde equipos separados escriben cada uno su propia capa de pruebas que se solapan.

## Síntomas

- **El build tarda más que una pausa para el café.** El pipeline de [integración continua](https://en.wikipedia.org/wiki/Continuous_integration) se ejecuta durante 40 minutos o más, y la mayor parte de ese tiempo se va en controlar un navegador.
- **La mayoría de las pruebas empiezan con «abre la página de inicio de sesión».** El grueso de la suite controla la interfaz de usuario con herramientas como Selenium, Cypress o Playwright, incluidas las pruebas cuyo tema real es una regla fiscal o un cálculo de fechas.
- **Una fase de regresión manual antes de cada lanzamiento.** Alguien recorre a mano una hoja de cálculo de casos de prueba, y la fecha del lanzamiento depende de lo rápido que puede hacer clic la gente.
- **Builds en rojo que nadie cree.** Los fallos a menudo son problemas de tiempos, choques de datos de prueba o una dependencia que estaba caída, así que la primera reacción ante el rojo es «vuélvela a ejecutar». Este es el problema de la [Prueba intermitente](../prueba-intermitente/) a escala.
- **Un cambio de una línea rompe docenas de pruebas.** Renombrar la etiqueta de un botón o mover un campo a otro paso de un asistente hace fallar cada prueba que recorre esa pantalla. Ese es el comportamiento de la [Prueba frágil](../prueba-frágil/).
- **Los fallos no dicen qué se rompió.** Una prueba en rojo informa de «element #confirm not visible after 30 s». Tienes que reproducir la sesión, leer los logs del servidor y adivinar.
- **Las pruebas unitarias son escasas o triviales.** Las pocas que existen prueban getters, o el código está tan enredado con frameworks y bases de datos que escribir una prueba unitaria parece imposible.
- **Un «equipo de automatización» dedicado.** Los desarrolladores escriben las funcionalidades; un grupo separado escribe después las pruebas de navegador, contra un blanco en movimiento.

## Causas

- **Las pruebas crecieron a partir del QA manual.** Los equipos que empiezan con testers manuales automatizan de forma natural lo que los testers ya hacen: hacer clic por la UI. Las herramientas de grabar y reproducir lo hacen fácil al principio, y Fowler señala que este enfoque «quickly runs into trouble, becoming an ice-cream cone» («pronto se mete en problemas y se convierte en un cono de helado»).
- **Código difícil de probar.** Cuando las reglas de negocio viven dentro de controladores, procedimientos almacenados o componentes de UI, la única costura que puedes alcanzar es el exterior del sistema en ejecución. La forma de las pruebas refleja la arquitectura.
- **División organizacional.** Si los desarrolladores no son responsables de las pruebas automatizadas, las personas que escriben las pruebas solo pueden alcanzar el sistema mediante sus interfaces públicas. La suite de pruebas sigue la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law).
- **Confianza mal ubicada.** Las pruebas de extremo a extremo parecen demostrar más porque ejercitan «lo real». Cada prueba sí cubre más código, pero lo cubre de forma superficial y con diagnósticos pobres.
- **Métricas que premian lo equivocado.** Contar los casos de prueba automatizados, o dar seguimiento al «porcentaje de casos manuales automatizados», empuja a los equipos a traducir uno a uno los scripts manuales a scripts de navegador.
- **No hay tiempo para refactorizar.** Sacar la lógica de la UI para que se pueda probar de forma unitaria es trabajo real. Añadir una prueba de navegador más es más barato hoy, así que el cono se hace más alto.

## Consecuencias

- **Retroalimentación lenta.** Los desarrolladores suben su código y esperan. Las esperas largas fomentan agrupar los cambios, lo que hace más difícil atribuir cada fallo y más arriesgado cada merge.
- **Alto coste por prueba.** Las pruebas de navegador necesitan servicios en ejecución, bases de datos con datos sembrados, cuentas de prueba y una cuadrícula de navegadores. El coste marginal de la siguiente prueba es alto, así que los casos límite se quedan sin probar.
- **Mala cobertura de las combinaciones.** Una regla de precios con 6 entradas podría necesitar 40 casos. Nadie escribe 40 recorridos de checkout, así que la mayoría de las combinaciones nunca se verifican.
- **Confianza que se erosiona.** Una vez que una parte significativa de los fallos es ruido, la gente ignora los builds en rojo, hace merge de todos modos y las regresiones reales se cuelan. El blog de pruebas de Google ha informado de que la mayoría de las transiciones de verde a rojo que observa en la integración continua involucran una prueba intermitente, lo que muestra lo rápido que el ruido puede ahogar la señal en las suites grandes.
- **Cuellos de botella en los lanzamientos.** La bola manual de encima se convierte en una puerta que convierte la entrega continua de vuelta en un evento programado.
- **Refactorizar pasa a ser arriesgado.** Paradójicamente, una suite enorme puede hacer más difícil el cambio. Como las pruebas están acopladas a las pantallas y los flujos, mejorar el código significa reescribir muchas pruebas, así que la gente deja de mejorar el código.

## Ejemplo

Una tienda en línea aplica un descuento de fidelización: los miembros gold obtienen un 10 % de descuento, y cualquier pedido de más de 100 $ después de los descuentos obtiene envío gratis. El equipo lo prueba de la única forma que conoce, por el navegador. Esto usa el test runner de Playwright, que es típico de este tipo de suite.

```typescript
import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/account");
}

async function checkout(page: Page, sku: string, quantity: number): Promise<void> {
  await page.goto(`/products/${sku}`);
  await page.getByLabel("Quantity").fill(String(quantity));
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.goto("/cart");
  await page.getByRole("button", { name: "Checkout" }).click();
}

test("gold member gets 10% off", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "MUG-01", 2); // 2 x $15.00
  await expect(page.getByTestId("order-total")).toHaveText("$27.00");
});

test("gold member over $100 gets free shipping", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "KETTLE-04", 3); // 3 x $40.00
  await expect(page.getByTestId("shipping")).toHaveText("Free");
});

test("standard member at exactly $100 pays shipping", async ({ page }) => {
  await loginAs(page, "standard.member@example.test");
  await checkout(page, "KETTLE-04", 2); // $80: no seeded product combination totals exactly $100
  await expect(page.getByTestId("shipping")).not.toHaveText("Free");
});

// ...and 60 more journeys like these, one per pricing rule and edge case.
```

Cada prueba tarda de 8 a 15 segundos, necesita una base de datos sembrada con usuarios y productos específicos, y comparte esos usuarios con otras pruebas que se ejecutan en paralelo. La tercera prueba muestra el coste real: construir el caso límite exacto por la UI es incómodo, así que termina probando lo equivocado. Cuando el botón «Checkout» pasa a ser «Continue to payment», las 63 pruebas fallan a la vez. Cuando el servicio del carrito está lento en un entorno de staging compartido, un puñado al azar agota su tiempo de espera. Ninguno de estos fallos dice nada sobre la regla de descuento.

## Solución refactorizada

Mueve cada verificación al nivel más bajo que pueda detectar el bug, y conserva un número pequeño de pruebas de alto nivel para lo que solo ellas pueden demostrar: que las partes están conectadas entre sí. En la práctica eso significa sacar la regla de la UI y después probarla de forma directa.

```typescript
// pricing.ts: the rule, with no framework, I/O, or UI.
export type Tier = "standard" | "gold";
export interface Line { sku: string; quantity: number; unitPriceCents: number }
export interface Quote { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number }

const FREE_SHIPPING_THRESHOLD_CENTS = 10_000;
const FLAT_SHIPPING_CENTS = 799;

export function quote(lines: readonly Line[], tier: Tier): Quote {
  const subtotalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const afterDiscount = subtotalCents - discountCents;
  const shippingCents = afterDiscount > FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
  return { subtotalCents, discountCents, shippingCents, totalCents: afterDiscount + shippingCents };
}
```

```typescript
// pricing.test.ts: dozens of cases in milliseconds, using Node's built-in runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote, type Line, type Tier } from "./pricing.js";

const mug = (quantity: number): Line => ({ sku: "MUG-01", quantity, unitPriceCents: 1_500 });

const cases: Array<{ name: string; lines: Line[]; tier: Tier; total: number; shipping: number }> = [
  { name: "gold gets 10% off", lines: [mug(2)], tier: "gold", total: 2_700 + 799, shipping: 799 },
  { name: "exactly $100 still pays shipping", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_000 }], tier: "standard", total: 10_799, shipping: 799 },
  { name: "one cent over is free", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_001 }], tier: "standard", total: 10_001, shipping: 0 },
  { name: "discount can drop below threshold", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 11_000 }], tier: "gold", total: 9_900 + 799, shipping: 799 },
];

for (const c of cases) {
  test(c.name, () => {
    const q = quote(c.lines, c.tier);
    assert.equal(q.totalCents, c.total);
    assert.equal(q.shippingCents, c.shipping);
  });
}
```

```typescript
// checkout.e2e.ts: one journey proves the wiring, not the arithmetic.
import { test, expect } from "@playwright/test";

test("a customer can place an order", async ({ page }) => {
  await page.goto("/products/MUG-01");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();
  await page.getByRole("button", { name: /checkout/i }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
});
```

Los casos límite que eran incómodos en el navegador ahora son una línea cada uno, y el caso de «el descuento baja por debajo del umbral», que a nadie se le había ocurrido recorrer con clics, sale de forma natural. Entre estos dos niveles, añade unas cuantas pruebas de integración: una de que el endpoint de checkout llama a `quote` con el nivel del cliente que viene de la base de datos, y [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) entre la tienda y el servicio de precios si se despliegan por separado. Usa un [Doble de prueba](../doble-de-prueba/) en las fronteras de los servicios para que cada una de esas pruebas siga siendo una [Prueba hermética](../prueba-hermética/).

Un plan práctico de migración:

1. **Mide la forma.** Cuenta las pruebas y el tiempo total de ejecución por nivel. No puedes dirigir lo que no ves.
2. **Detén la hemorragia.** Acordad que las reglas de negocio nuevas llevan pruebas unitarias, y que las pruebas de navegador nuevas necesitan una razón que un nivel más bajo no pueda cubrir.
3. **Baja las pruebas una por una.** Para cada prueba de navegador lenta o intermitente, pregunta «¿qué bug detectaría esto?». Escribe esa verificación en el nivel más bajo que lo pueda detectar, y después borra o fusiona la prueba de navegador.
4. **Haz que el código se pueda probar sobre la marcha.** Extrae las reglas de los controladores y los componentes (un [Objeto humilde](../objeto-humilde/) para la capa de UI ayuda). La arquitectura y la forma de las pruebas mejoran juntas.
5. **Mantén la punta delgada y robusta.** Usa el [Objeto de página](../objeto-de-página/) en las pruebas de UI que queden, y ejecútalas contra un entorno estable.
6. **Automatiza la bola manual.** Conserva las pruebas exploratorias hechas por humanos, que encuentran cosas que los scripts nunca van a encontrar, pero retira la pasada de regresión manual con guion.

El objetivo es un portafolio, no un triángulo perfecto. El artículo de Fowler de 2021 sobre las formas de las pruebas señala que la gente no se pone de acuerdo en qué significa «unitaria», y formas como el «testing trophy» le dan más peso a las pruebas de integración. Esos son debates razonables. El cono de helado es la forma que nadie defiende: la mayor parte del peso en la capa más lenta y que menos diagnostica.

## Cuándo usarlo

Una suite cargada hacia arriba nunca es el objetivo, pero apoyarse en pruebas de alto nivel es una elección razonable y temporal en unas cuantas situaciones:

- **Código heredado sin costuras.** Cuando heredas un sistema que no se puede probar de forma unitaria sin una cirugía mayor, las pruebas amplias de extremo a extremo o la [Prueba de caracterización](../prueba-de-caracterización/) son la red de seguridad que hace posible esa cirugía. Planifica reducirlas conforme añades pruebas de nivel más bajo.
- **Prototipos y demos de vida corta.** Un puñado de pruebas de recorrido sobre código que se va a desechar en un mes es más barato que diseñar para que se pueda probar.
- **Sistemas de pegamento delgados.** Un servicio que sobre todo reenvía solicitudes entre sistemas de terceros tiene poca lógica que probar de forma unitaria. La mayor parte de su riesgo vive en la integración, así que la forma se carga hacia arriba de forma legítima (aunque las pruebas de contrato siguen siendo mejores que las pruebas completas de navegador).
- **Aceptación de un producto de un proveedor.** Cuando configuras un producto comercial en lugar de escribir código, las pruebas desde fuera hacia dentro pueden ser las únicas que puedes escribir.

## Cuándo no usarlo

- **Cuando el código contiene reglas de negocio reales.** La lógica de precios, de programación de citas, de elegibilidad y de validación pertenece a pruebas unitarias rápidas con muchos casos.
- **Cuando el equipo practica la integración o la entrega continua.** Los pipelines que tardan una hora anulan el propósito de integrar muchas veces al día.
- **Cuando los fallos intermitentes se vuelven a ejecutar como rutina.** Esa costumbre significa que la suite ya perdió su valor como señal; añadir más pruebas de nivel alto la empeora.
- **Cuando un cambio en la UI rompe muchas pruebas sin relación.** Esa es la forma diciéndote que la mayoría de las pruebas están acopladas a la capa equivocada.
- **Cuando los lanzamientos esperan una pasada de regresión manual.** Esa bola es la capa más cara de todas, y escala con cada funcionalidad que añades.

## Patrones relacionados

- [Pirámide de pruebas](../pirámide-de-pruebas/): la forma sana que el cono de helado invierte; muchas pruebas unitarias rápidas, menos pruebas de servicio, muy pocas pruebas de UI.
- [Prueba intermitente](../prueba-intermitente/): los fallos no deterministas que las suites cargadas hacia arriba producen al por mayor.
- [Prueba frágil](../prueba-frágil/): la rotura determinista por cambios sin relación, típica de las pruebas acopladas a pantallas y flujos.
- [Objeto de página](../objeto-de-página/): evita que las pruebas de navegador que sí conservas se rompan con cada cambio de marcado.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): reemplaza muchas pruebas de extremo a extremo entre servicios con verificaciones de contrato rápidas y dirigidas.
- [Prueba hermética](../prueba-hermética/): pruebas que traen sus propias dependencias, lo que elimina gran parte del ruido del entorno.
- [Doble de prueba](../doble-de-prueba/): los sustitutos que te permiten probar una unidad sin que todo el sistema esté en ejecución.
- [Integración continua](../integración-continua/): la práctica que más sufre con una suite lenta y poco fiable.

## Referencias y lecturas adicionales

- Alister Scott, «Introducing the software testing ice-cream cone (anti-pattern)», blog WatirMelon, 2012. La publicación que le puso nombre al antipatrón y lo dibujó.
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009. Presenta la pirámide de automatización de pruebas.
- Martin Fowler, «Test Pyramid», martinfowler.com, 2012. <https://martinfowler.com/bliki/TestPyramid.html>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, «On the Diverse And Fantastical Shapes of Testing», martinfowler.com, 2021. <https://martinfowler.com/articles/2021-test-shapes.html>
- Mike Wacker, «Just Say No to More End-to-End Tests», Google Testing Blog, 2015. <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- John Micco, «Flaky Tests at Google and How We Mitigate Them», Google Testing Blog, 2016. <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. Los capítulos sobre pruebas hablan de los tamaños de las pruebas y de la forma de la suite. <https://abseil.io/resources/swe-book>
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Muestra cómo hacer crecer un sistema con un equilibrio de pruebas de extremo a extremo y unitarias.
- Wikipedia, «Test automation». <https://en.wikipedia.org/wiki/Test_automation>
