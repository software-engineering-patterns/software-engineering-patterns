---
title: Objeto de página
slug: objeto-de-página
category: testing
kind: pattern
summary: Envuelve una página o un componente importante de la interfaz en un objeto con una API propia de la aplicación, para que las pruebas describan lo que una persona usuaria hace y ve en lugar de cómo encontrar los elementos.
aliases:
  - Modelo de objetos de página
  - POM
  - Driver de ventana
  - Page Object
  - Page Object Model
  - Window Driver
tags:
  - ui-testing
  - end-to-end-testing
  - test-automation
  - encapsulation
related:
  - patrón-screenplay
  - fachada
  - prueba-frágil
  - prueba-intermitente
  - pirámide-de-pruebas
  - aserción-personalizada
  - constructor-de-datos-de-prueba
  - compuesto
---
# Objeto de página

## Resumen

Un objeto de página (page object) es una clase que representa una página, o una parte importante de una página, en una interfaz de usuario que se prueba. Expone lo que una persona usuaria puede hacer y ver ahí (`applyCoupon("SPRING10")`, `total`, `proceedToCheckout()`) y esconde los selectores, las esperas y la mecánica de los widgets necesarios para hacerlo. Las pruebas hablan con los objetos de página en lugar de con el [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model), así que un cambio de marcado se arregla en una sola clase en lugar de en cada prueba que toca la página.

## También conocido como

Modelo de objetos de página (Page Object Model, POM). Martin Fowler señala que la idea es más antigua que su nombre centrado en la web; él la había descrito antes para aplicaciones de escritorio como un driver de ventana (window driver). En el mundo de las pruebas web, el nombre se difundió a través del proyecto Selenium, cuya documentación ha recomendado el patrón durante muchos años.

## Intención

Darles a las pruebas de interfaz una API estable y que revele la intención sobre la interfaz de usuario, para que las pruebas expresen el comportamiento de la persona usuaria y sobrevivan a los cambios en la estructura de la interfaz.

## Problema

Un equipo mantiene pruebas de extremo a extremo para el checkout de una tienda en línea. Las primeras pruebas se grabaron o se escribieron directamente contra la API de automatización del navegador:

```typescript
await page.click("#cart > div.summary > form > input.coupon");
await page.fill("#cart > div.summary > form > input.coupon", "SPRING10");
await page.click("#cart > div.summary > form > button:nth-child(3)");
await expect(page.locator("div.summary span.total-amount")).toHaveText("$45.00");
```

Sesenta pruebas tienen este aspecto. Después, el equipo de diseño lanza un nuevo layout del carrito: el resumen se mueve a un componente de barra lateral y el campo del cupón recibe un nuevo envoltorio. Cuarenta pruebas fallan, ninguna por un defecto real. Arreglarlas significa buscar los mismos selectores en cuarenta archivos, y cada persona que los arregla elige reemplazos ligeramente distintos.

La legibilidad también sufre. Una responsable de producto que revisa una prueba que falla no puede saber qué intentaba hacer. Tampoco, después de unos meses, puede saberlo quien la escribió. Las esperas y los reintentos para la solicitud del cupón se copian y pegan de forma inconsistente, así que algunas pruebas son intermitentes en las máquinas de CI lentas y otras no. Cada prueba vuelve a codificar un conocimiento sobre la página que debería existir en exactamente un lugar.

Este es el problema de la [Prueba frágil](../prueba-frágil/) en su forma de interfaz: pruebas que se rompen cuando cambia la interfaz, aunque el comportamiento no haya cambiado.

## Contexto y fuerzas

- **La estructura de la interfaz cambia con más frecuencia que el comportamiento.** Los layouts, las clases CSS y las bibliotecas de componentes cambian por razones de diseño; «aplicar un cupón» sigue igual durante años.
- **Las pruebas de interfaz son caras.** Son lentas y difíciles de depurar, así que cada una debe justificar su existencia y ser barata de mantener. La [Pirámide de pruebas](../pirámide-de-pruebas/) las mantiene pocas por esta razón.
- **La asincronía está en todas partes.** Los elementos aparecen tarde, los botones se deshabilitan mientras se ejecutan las solicitudes, y esperar con descuido convierte las pruebas en una fábrica de [Pruebas intermitentes](../prueba-intermitente/).
- **Las pruebas deberían leerse como la intención de la persona usuaria.** Alguien que conoce el producto debería poder seguir una prueba sin saber CSS.
- **El encapsulamiento puede ir demasiado lejos.** Un objeto de página que afirma resultados o esconde pasos importantes hace opacas las pruebas.
- **Las páginas no son la unidad correcta en las aplicaciones modernas.** Las aplicaciones de una sola página son composiciones de componentes; una clase por URL a menudo se convierte en un [Objeto dios](../objeto-dios/).

## Solución

Para cada página, o cada componente importante de una página, escribe una clase que:

1. **Reciba el driver de automatización** (un `Page` de Playwright, una instancia de WebDriver) y un elemento raíz cuando represente un componente.
2. **Sea dueña de los localizadores.** Cada selector de esa parte de la interfaz vive aquí, idealmente basado en atributos visibles para la persona usuaria, como roles y etiquetas, o en IDs de prueba dedicados.
3. **Exponga operaciones a nivel de usuario** como `applyCoupon(code)`, nombradas según lo que hace una persona usuaria, no según los widgets que se usan.
4. **Exponga el estado observable** en términos de usuario: un total, una lista de partidas, un mensaje de error.
5. **Devuelva el siguiente objeto de página** cuando una acción navega, para que la prueba se lea como un recorrido: `await cart.proceedToCheckout()` devuelve un `CheckoutPage`.

La regla práctica de Fowler es que un objeto de página debería permitir que una prueba haga cualquier cosa y vea cualquier cosa que puede una persona, mediante una interfaz que esconda los widgets. La documentación de Selenium añade una guía muy adoptada: los objetos de página no deberían hacer aserciones por sí mismos; dan la información y dejan la verificación a la prueba. Eso mantiene visibles en la prueba las expectativas de cada prueba.

Los participantes son:

- **Prueba**: describe un escenario usando objetos de página y hace las aserciones.
- **Objetos de página**: uno por página o componente principal, que exponen operaciones y estado.
- **Objetos de componente**: objetos de página para fragmentos reutilizables (encabezado, tarjeta de producto, formulario de dirección), combinados en objetos de página más grandes con una estructura parecida a la de [Compuesto](../compuesto/).
- **Driver**: la biblioteca de automatización del navegador, que solo se usa dentro de los objetos de página.

Un objeto de página es una [Fachada](../fachada/) sobre la interfaz, especializada para las pruebas. Se distingue del [Patrón Screenplay](../patrón-screenplay/), que modela al actor y sus tareas en lugar de las páginas. Screenplay surgió de la observación de que los objetos de página grandes violan el principio de responsabilidad única; muchos equipos usan clases parecidas a objetos de página como la capa más baja por debajo de las interacciones de Screenplay.

## Estructura

```mermaid
classDiagram
    class CheckoutTest
    class CartPage {
        +open() CartPage
        +line(sku) CartLine
        +applyCoupon(code)
        +total Locator
        +proceedToCheckout() CheckoutPage
    }
    class CartLine {
        +setQuantity(n)
        +remove()
        +subtotal Locator
    }
    class CheckoutPage {
        +address AddressForm
        +placeOrder() ConfirmationPage
    }
    class AddressForm {
        +fill(address)
    }
    class ConfirmationPage {
        +orderNumber Locator
    }
    class Driver
    CheckoutTest --> CartPage
    CartPage *-- CartLine
    CartPage ..> CheckoutPage : navigates to
    CheckoutPage *-- AddressForm
    CheckoutPage ..> ConfirmationPage : navigates to
    CartPage --> Driver
    CheckoutPage --> Driver
```

La prueba solo conoce objetos de página. Los objetos de página contienen objetos de componente para los fragmentos repetidos y devuelven nuevos objetos de página cuando las acciones navegan. Solo los objetos de página y de componente tocan el driver. Cuando cambia el marcado del carrito, cambian `CartPage` y `CartLine` y las pruebas no.

## Ejemplo

Este ejemplo usa Playwright Test, ya que el patrón existe para envolver una biblioteca de automatización del navegador. El estado de solo lectura se expone como objetos `Locator` de Playwright para que las pruebas puedan usar las aserciones con reintento automático de Playwright, lo que evita escribir esperas a mano.

```typescript
// e2e/pages/cart-page.ts
import type { Locator, Page } from "@playwright/test";
import { CheckoutPage } from "./checkout-page";

export class CartLine {
  constructor(private readonly root: Locator) {}

  get subtotal(): Locator {
    return this.root.getByTestId("line-subtotal");
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.root.getByLabel("Quantity").fill(String(quantity));
    await this.root.getByLabel("Quantity").press("Enter");
  }

  async remove(): Promise<void> {
    await this.root.getByRole("button", { name: "Remove" }).click();
  }
}

export class CartPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<this> {
    await this.page.goto("/cart");
    return this;
  }

  line(sku: string): CartLine {
    return new CartLine(this.page.getByTestId(`cart-line-${sku}`));
  }

  get total(): Locator {
    return this.page.getByTestId("cart-total");
  }

  get couponError(): Locator {
    return this.page.getByRole("alert").filter({ hasText: /coupon/i });
  }

  async applyCoupon(code: string): Promise<void> {
    await this.page.getByLabel("Coupon code").fill(code);
    const applied = this.page.waitForResponse((r) => r.url().includes("/api/cart/coupon"));
    await this.page.getByRole("button", { name: "Apply coupon" }).click();
    await applied; // the page is stable once the cart has been recalculated
  }

  async proceedToCheckout(): Promise<CheckoutPage> {
    await this.page.getByRole("link", { name: "Checkout" }).click();
    await this.page.waitForURL("**/checkout");
    return new CheckoutPage(this.page);
  }
}
```

```typescript
// e2e/pages/checkout-page.ts
import type { Locator, Page } from "@playwright/test";

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  postalCode: string;
}

class AddressForm {
  constructor(private readonly root: Locator) {}

  async fill(address: ShippingAddress): Promise<void> {
    await this.root.getByLabel("Full name").fill(address.fullName);
    await this.root.getByLabel("Street").fill(address.street);
    await this.root.getByLabel("City").fill(address.city);
    await this.root.getByLabel("Postal code").fill(address.postalCode);
  }
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}
  get orderNumber(): Locator {
    return this.page.getByTestId("order-number");
  }
}

export class CheckoutPage {
  readonly address: AddressForm;

  constructor(private readonly page: Page) {
    this.address = new AddressForm(page.getByRole("group", { name: "Shipping address" }));
  }

  async placeOrder(): Promise<ConfirmationPage> {
    await this.page.getByRole("button", { name: "Place order" }).click();
    await this.page.waitForURL("**/orders/*/confirmation");
    return new ConfirmationPage(this.page);
  }
}
```

Las pruebas ahora se leen como recorridos de la persona usuaria, y cada aserción está en la prueba. Poblar el carrito con una llamada a la API reserva el navegador para la parte que de verdad se prueba.

```typescript
// e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";
import { CartPage } from "./pages/cart-page";

test.beforeEach(async ({ request }) => {
  // Arrange through the API; only the behavior under test goes through the UI.
  await request.post("/api/test/cart", { data: { items: [{ sku: "MUG-01", quantity: 2 }] } });
});

test("a valid coupon reduces the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("SPRING10");

  await expect(cart.total).toHaveText("$27.00");
});

test("an expired coupon shows an error and keeps the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("WINTER2020");

  await expect(cart.couponError).toContainText("expired");
  await expect(cart.total).toHaveText("$30.00");
});

test("a customer can place an order", async ({ page }) => {
  const cart = await new CartPage(page).open();
  await cart.line("MUG-01").setQuantity(3);
  await expect(cart.line("MUG-01").subtotal).toHaveText("$45.00");

  const checkout = await cart.proceedToCheckout();
  await checkout.address.fill({
    fullName: "Pat Doe", street: "1 Main St", city: "Springfield", postalCode: "12345",
  });
  const confirmation = await checkout.placeOrder();

  await expect(confirmation.orderNumber).toHaveText(/^ORD-\d{6}$/);
});
```

Cuando el carrito se mueve a una barra lateral, solo cambia `CartPage`. Cuando el endpoint del cupón cambia de URL, cambia un solo `waitForResponse`. Las pruebas se quedan como están.

## Cuándo usarlo

- Escribes pruebas de interfaz (de navegador, móviles o de escritorio) que interactúan con las mismas pantallas desde varias pruebas.
- La interfaz cambia con regularidad por razones de diseño y las pruebas se siguen rompiendo sin defectos reales.
- Las pruebas contienen selectores y esperas repetidos que la gente copia entre archivos.
- Quieres código de prueba legible para personas que conocen el producto más que el marcado.
- Estás construyendo un conjunto compartido de funciones auxiliares de interfaz que usarán las pruebas de varios equipos.

## Cuándo no usarlo

- Tienes solo un puñado de pruebas de humo de interfaz que rara vez cambian; las llamadas directas y legibles a localizadores están bien.
- El comportamiento se puede probar por debajo de la interfaz. Baja la prueba en la [Pirámide de pruebas](../pirámide-de-pruebas/) en lugar de invertir en abstracciones de interfaz.
- Tu suite creció hasta tener flujos largos con varios roles a través de muchas páginas, y los objetos de página se inflaron hasta ser clases dios; considera el [Patrón Screenplay](../patrón-screenplay/).
- Las pruebas a nivel de componente (por ejemplo con Testing Library) ya consultan por rol y etiqueta dentro de un solo componente; un objeto de página sobre un componente añade poco.
- Usarías el objeto de página para esconder aserciones y preparación al punto de que las pruebas ya no muestren qué verifican.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios de interfaz se arreglan en una sola clase | Otra capa de código que diseñar, revisar y mantener |
| Las pruebas se leen como la intención de la persona usuaria | Los objetos de página crecen hasta ser clases dios en las páginas complejas |
| La lógica de espera y sincronización queda centralizada | Los métodos que devuelven la navegación pueden ser incómodos con flujos condicionales |
| Fomenta la reutilización entre pruebas y equipos | Fomenta hacerlo todo a través de la interfaz, incluso la preparación |
| Fácil de adoptar de forma incremental | Las jerarquías de páginas basadas en herencia se hacen rígidas |

La tensión central está entre una API amplia y cómoda y una centrada y mantenible. Los equipos tienden a añadir al objeto de página de esa página cada función auxiliar que alguien necesita, y después de un año `CheckoutPage` tiene 80 métodos, algunos de ellos ejecutando flujos completos. Resístelo modelando componentes en lugar de páginas, manteniendo los métodos al nivel de acciones individuales de la persona usuaria, y moviendo los flujos de varios pasos a la prueba o a una capa superior (una tarea, en términos de Screenplay). Un objeto de página debería ser lo bastante pequeño para leerlo de una sentada.

## Notas de implementación

- **Prefiere localizadores visibles para la persona usuaria.** Los roles, las etiquetas y el texto visible sobreviven mejor a los cambios de marcado que las rutas CSS y además verifican un poco la accesibilidad. Usa IDs de prueba donde no exista un asidero estable visible para la persona usuaria.
- **Mantén las aserciones en las pruebas.** Expón estado, no veredictos. Un método como `isCouponApplied()` es aceptable como consulta, pero un `verifyCouponApplied()` que lanza una excepción esconde la expectativa.
- **Devuelve localizadores o valores a propósito.** Devolver un `Locator` permite que las pruebas usen aserciones con espera automática; devolver una cadena ya leída saca una foto de la página en un momento que puede ser demasiado temprano.
- **Modela componentes.** Fowler señala que los objetos de página normalmente deberían representar elementos importantes de una página y no la página completa. Un objeto de componente `ProductCard` o `AddressForm` se reutiliza entre páginas.
- **Compón, no heredes.** Un `BasePage` compartido con unas cuantas funciones auxiliares está bien; los árboles de herencia profundos de páginas no.
- **Prepara el estado fuera de la interfaz.** Pobla los datos mediante APIs o la base de datos. Usa la interfaz solo para el comportamiento que se prueba; hace las pruebas más rápidas y menos intermitentes.
- **Pon la espera en el objeto de página.** Si una acción dispara una solicitud, la acción debería esperar a que se asiente, para que cada prueba obtenga gratis la sincronización correcta.
- **Combínalo con constructores de datos.** Un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) puede construir los payloads de API que se usan para poblar, y una [Aserción personalizada](../aserción-personalizada/) puede envolver verificaciones de interfaz repetidas.

## Usos conocidos

- La documentación de Selenium describe los modelos de objetos de página como una práctica recomendada, y los bindings de Java de Selenium incluyeron durante mucho tiempo una función auxiliar `PageFactory` para inicializar objetos de página.
- La documentación de Playwright incluye una guía de modelos de objetos de página construida sobre sus tipos `Page` y `Locator`.
- La documentación y los proyectos base de WebdriverIO usan objetos de página como la estructura predeterminada.
- Las pruebas móviles con Appium suelen seguir el mismo patrón con el nombre de «screen objects».
- Serenity BDD admite objetos de página y también ofrece el Patrón Screenplay como alternativa para suites más grandes.

## Patrones relacionados

- [Patrón Screenplay](../patrón-screenplay/): modela actores, tareas y preguntas en lugar de páginas; una evolución para suites grandes.
- [Fachada](../fachada/): el patrón estructural que un objeto de página aplica a una interfaz de usuario.
- [Compuesto](../compuesto/): los objetos de componente se anidan dentro de los objetos de página como se anidan los componentes de la interfaz.
- [Prueba frágil](../prueba-frágil/): el antipatrón que atienden principalmente los objetos de página.
- [Prueba intermitente](../prueba-intermitente/): centralizar las esperas en los objetos de página elimina una fuente común de intermitencia.
- [Pirámide de pruebas](../pirámide-de-pruebas/): mantiene pequeño el número de pruebas de interfaz y, por lo tanto, de objetos de página.
- [Aserción personalizada](../aserción-personalizada/): el lugar para las verificaciones de interfaz reutilizables, en lugar de dentro de los objetos de página.
- [Constructor de datos de prueba](../constructor-de-datos-de-prueba/): construye los datos que se usan para poblar el estado antes de los pasos de la interfaz.

## Referencias y lecturas adicionales

- Martin Fowler, «PageObject», martinfowler.com, 2013. <https://martinfowler.com/bliki/PageObject.html>
- Documentación de Selenium, «Page object models». <https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/>
- Documentación de Playwright, «Page object models». <https://playwright.dev/docs/pom>
- Andy Palmer, Antony Marcano, Jan Molak y John Ferguson Smart, «Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern», InfoQ, 2016. <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Documentación de Testing Library, «About Queries», sobre las consultas por rol y etiqueta. <https://testing-library.com/docs/queries/about/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. Fragile Test y las causas de la sensibilidad a la interfaz. <http://xunitpatterns.com/>
- Wikipedia, «Selenium (software)». <https://en.wikipedia.org/wiki/Selenium_(software)>
