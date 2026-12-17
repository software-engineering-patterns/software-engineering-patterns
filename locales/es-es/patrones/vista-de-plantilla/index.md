---
title: Vista de plantilla
slug: vista-de-plantilla
category: enterprise-application
kind: pattern
summary: Genera la salida escribiendo la página como una plantilla estática con marcadores que se reemplazan por valores dinámicos cuando se solicita la página.
aliases:
  - Página de servidor
  - Motor de plantillas
  - Template View
  - Server Page
  - Template Engine
tags:
  - web
  - presentation
  - rendering
  - html
  - poeaa
related:
  - vista-de-transformación
  - vista-en-dos-pasos
  - controlador-frontal
  - controlador-de-página
  - modelo-vista-controlador
  - renderizado-del-lado-del-servidor
  - separación-de-responsabilidades
---
# Vista de plantilla

## Resumen

La vista de plantilla genera una página partiendo de la página misma: marcado en su mayoría estático con marcadores incrustados donde van los valores dinámicos. En el momento de la solicitud, un motor de plantillas llena los marcadores a partir de un modelo que prepara el controlador. Como la plantilla se parece a la salida, quienes diseñan y quienes desarrollan pueden leerla y editarla directamente, y por eso casi todos los frameworks web que generan del lado del servidor incluyen un motor de plantillas.

## También conocido como

Página de servidor (Server Page, como en las páginas JSP, ASP y PHP), motor de plantillas (template engine) o [sistema de plantillas web](https://en.wikipedia.org/wiki/Web_template_system).

## Intención

Separar el aspecto de una página del código que calcula sus datos, expresando la página como marcado con marcadores de posición y llenándolos a partir de un modelo preparado en el momento de generar la salida.

## Problema

Una aplicación de facturación les envía por correo a los clientes una factura en HTML y muestra la misma factura en pantalla. La primera versión construye el HTML en el código: una función concatena cadenas, recorre las líneas de la factura, da formato a la moneda y agrega las etiquetas de cierre. Funciona hasta que el equipo de diseño pide un layout nuevo. Cada cambio, incluso mover la línea de impuestos, implica editar TypeScript, encontrar el `+` correcto en una función de 200 líneas y esperar que las etiquetas sigan balanceadas.

Luego llega un informe de bug. Un cliente nombró a su empresa `<script>alert(1)</script> Ltd`, y la página de la factura ejecutó el script. Alguien olvidó escapar un campo entre docenas. Es un hueco de [cross-site scripting](https://en.wikipedia.org/wiki/Cross-site_scripting) (XSS), y el código que monta cadenas facilita crearlo y dificulta detectarlo.

Lo que el equipo quiere es ver la página como página: un archivo que se lea como el HTML que produce, donde las partes dinámicas sean evidentes, donde el escape ocurra por defecto y donde una persona diseñadora pueda ajustar el layout sin tocar el código de negocio.

## Contexto y fuerzas

- **Las páginas son mayormente estáticas.** La estructura y el estilo de una factura cambian rara vez comparados con los números que contiene.
- **Distintas personas son dueñas de distintas partes.** Quienes diseñan son dueños del marcado y los estilos; quienes desarrollan, de los datos y la lógica.
- **Las partes dinámicas necesitan lógica.** Los bucles sobre las líneas de la factura, los condicionales para descuentos opcionales y el formato del dinero y las fechas tienen que vivir en algún lugar.
- **La lógica en las plantillas se expande.** Todo lenguaje de plantillas permite escribir código real en la página, y con el tiempo ese código se acumula hasta que la plantilla es un programa.
- **Seguridad por defecto.** Los valores que vienen de las personas usuarias deben escaparse según el contexto de salida (texto HTML, atributos, URLs), y el escape no debe depender de la memoria.
- **Las herramientas importan.** Los editores, los linters y las vistas previas funcionan mejor cuando la plantilla se parece a la salida final.

## Solución

Escribe cada página como una plantilla: marcado estático con marcadores para el contenido dinámico. Los marcadores pueden ser sustituciones simples (`{{ customer.name }}`), condicionales y bucles. Un motor de plantillas analiza la plantilla y, en el momento de la solicitud, evalúa los marcadores contra un modelo que proporciona el controlador.

El consejo clave de Fowler es mantener la plantilla tan tonta como sea posible y empujar la lógica hacia un **objeto auxiliar**. La plantilla le hace preguntas simples al auxiliar («¿la factura está vencida?», «¿cuál es el total con formato?») y nunca calcula nada por sí misma. Esto mantiene la plantilla legible para personas que no programan y mantiene la lógica fácil de probar.

Los participantes son:

- **Plantilla**: la página con marcadores incrustados.
- **Motor de plantillas**: analiza la plantilla, evalúa los marcadores, escapa la salida y produce el resultado.
- **Modelo o modelo de vista**: los datos que el controlador prepara para la página.
- **Auxiliar**: un objeto que envuelve el modelo y expone valores listos para la presentación y predicados simples.
- **Controlador**: elige la plantilla y construye el modelo; consulta [Controlador frontal](../controlador-frontal/) y [Controlador de página](../controlador-de-página/).

La decisión que lo define es la dirección de la generación. En la vista de plantilla, la **salida guía** el proceso: recorres la plantilla y extraes datos donde los marcadores los piden. Su hermana, la [Vista de transformación](../vista-de-transformación/), hace lo contrario: recorres los **datos de entrada** y emites salida por cada elemento que encuentras. Cuando necesitas un aspecto común para todo el sitio encima de cualquiera de las dos, agrega una [Vista en dos pasos](../vista-en-dos-pasos/).

## Estructura

```mermaid
flowchart LR
    C[Controller] -->|builds| M[Model]
    C -->|selects| T[Template]
    M --> H[Helper]
    T --> E[Template engine]
    H --> E
    E -->|escaped HTML| R[Response]
```

El controlador carga los datos del dominio y los envuelve en un auxiliar. Elige una plantilla por nombre y le entrega ambos al motor. El motor recorre la plantilla de arriba abajo, copiando el marcado estático y pidiéndole al auxiliar cada valor marcado, escapando cada uno antes de escribirlo. La plantilla nunca llega directamente a la base de datos ni al modelo de dominio.

## Ejemplo

El TypeScript moderno puede expresar la vista de plantilla sin un lenguaje de plantillas aparte, usando tagged template literals. La etiqueta `html` de abajo escapa cada valor interpolado a menos que ya esté marcado como HTML seguro, así que la opción por defecto es la segura.

```typescript
class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

type Interpolation = string | number | SafeHtml | null | undefined | false | Interpolation[];

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Interpolation[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

El auxiliar convierte los datos del dominio exactamente en lo que necesita la página: cadenas con formato y respuestas de sí o no. Contiene toda la lógica que de otro modo se filtraría a la plantilla.

```typescript
interface Invoice {
  number: string;
  customerName: string;
  issuedOn: Date;
  dueOn: Date;
  currency: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  discountCents: number;
  taxRate: number; // 0.2 for 20%
  paidOn?: Date;
}

class InvoiceHelper {
  private readonly money: Intl.NumberFormat;
  private readonly date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

  constructor(private readonly invoice: Invoice, private readonly today: Date) {
    this.money = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency });
  }

  get number() { return this.invoice.number; }
  get customerName() { return this.invoice.customerName; }
  get issuedOn() { return this.date.format(this.invoice.issuedOn); }
  get dueOn() { return this.date.format(this.invoice.dueOn); }

  get lines() {
    return this.invoice.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitPrice: this.formatCents(l.unitPriceCents),
      amount: this.formatCents(l.quantity * l.unitPriceCents),
    }));
  }

  private get subtotalCents() {
    return this.invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  private get taxCents() {
    return Math.round((this.subtotalCents - this.invoice.discountCents) * this.invoice.taxRate);
  }

  get hasDiscount() { return this.invoice.discountCents > 0; }
  get subtotal() { return this.formatCents(this.subtotalCents); }
  get discount() { return this.formatCents(-this.invoice.discountCents); }
  get tax() { return this.formatCents(this.taxCents); }
  get total() { return this.formatCents(this.subtotalCents - this.invoice.discountCents + this.taxCents); }
  get isPaid() { return this.invoice.paidOn !== undefined; }
  get isOverdue() { return !this.isPaid && this.today > this.invoice.dueOn; }

  private formatCents(cents: number) {
    return this.money.format(cents / 100);
  }
}
```

Ahora la plantilla se lee como la página. Contiene solo sustitución, un bucle y condicionales sobre predicados del auxiliar.

```typescript
export const invoiceTemplate = (h: InvoiceHelper) => html`
  <article class="invoice">
    <header>
      <h1>Invoice ${h.number}</h1>
      <p>Billed to ${h.customerName}</p>
      <p>Issued ${h.issuedOn}, due ${h.dueOn}</p>
      ${h.isOverdue && html`<p class="badge badge-overdue">Overdue</p>`}
      ${h.isPaid && html`<p class="badge badge-paid">Paid</p>`}
    </header>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>
        ${h.lines.map((line) => html`
          <tr><td>${line.description}</td><td>${line.quantity}</td><td>${line.unitPrice}</td><td>${line.amount}</td></tr>
        `)}
      </tbody>
    </table>
    <dl class="totals">
      <dt>Subtotal</dt><dd>${h.subtotal}</dd>
      ${h.hasDiscount && html`<dt>Discount</dt><dd>${h.discount}</dd>`}
      <dt>Tax</dt><dd>${h.tax}</dd>
      <dt>Total</dt><dd>${h.total}</dd>
    </dl>
  </article>`;

// In a page controller:
declare function loadInvoice(id: string): Promise<Invoice>;

export async function showInvoice(invoiceId: string): Promise<string> {
  const invoice = await loadInvoice(invoiceId);
  return invoiceTemplate(new InvoiceHelper(invoice, new Date())).toString();
}
```

El cliente llamado `<script>alert(1)</script> Ltd` ahora se muestra como texto inofensivo, porque cada valor pasa por `escapeHtml` a menos que sea un `SafeHtml` producido por la propia etiqueta `html`. El auxiliar se puede probar con aserciones simples (`expect(helper.total).toBe("$123.00")`), y a la plantilla no le queda nada que valga la pena probar unitariamente más allá de un snapshot.

La misma estructura se aplica sin cambios con un lenguaje de plantillas dedicado como Handlebars, Jinja, Razor o ERB: la plantilla tiene marcadores, el auxiliar o el modelo de vista hace el razonamiento y el motor escapa por defecto.

## Cuándo usarlo

- Páginas HTML generadas en el servidor, correos o documentos cuya estructura es mayormente fija y cuyo contenido varía.
- Equipos donde las personas diseñadoras o editoras de contenido necesitan cambiar el marcado sin tocar la lógica de la aplicación.
- Quieres que el código fuente de una página se parezca a su salida, para que los editores, las vistas previas y la revisión de código sean sencillos.
- Producir formatos de texto distintos de HTML a partir de una forma fija, como archivos de configuración, esqueletos de migraciones SQL o correos de texto plano.
- Cualquier situación donde la generación por defecto de tu framework sea un motor de plantillas; usarlo como se pensó es mejor que luchar contra él.

## Cuándo no usarlo

- La estructura de la salida la determina la estructura de la entrada, por ejemplo al generar un árbol de documento arbitrario o un modelo de contenido cuyos tipos de elementos varían. La [Vista de transformación](../vista-de-transformación/) lo gestiona de forma más natural.
- Debes aplicar un aspecto global a muchas páginas y cambiarlo por inquilino o por dispositivo. Usa una [Vista en dos pasos](../vista-en-dos-pasos/), posiblemente con plantillas para cada paso.
- Interfaces muy interactivas del lado del cliente, donde un framework de componentes que vuelve a generar la salida ante cambios de estado encaja mejor que las plantillas de una sola pasada.
- Cuando las plantillas ya se convirtieron en programas, con llamadas a la base de datos, reglas de negocio y condicionales anidados. Agregar más plantillas no ayudará; mueve primero la lógica a los auxiliares y al dominio.
- Salidas legibles por máquinas, como el JSON de una API. Serializa directamente las estructuras de datos en lugar de generar texto con plantillas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La plantilla se parece a la salida, así que es fácil de leer y editar | Los lenguajes de plantillas facilitan meter lógica, y la lógica se acumula |
| Quienes diseñan y quienes desarrollan pueden trabajar en archivos separados | Las plantillas son difíciles de probar unitariamente; los bugs aparecen al generar la salida |
| Los motores maduros ofrecen por defecto un escape sensible al contexto | Cada motor tiene su propia sintaxis, sus peculiaridades y su curva de aprendizaje |
| Rápido de construir en el caso común de páginas mayormente estáticas | Los fragmentos de layout repetidos tienden a copiarse entre plantillas a menos que agregues un paso de layout |
| Funciona con cualquier estilo de controlador | Los errores en las plantillas suelen detectarse tarde, a menos que el motor verifique tipos |

La tensión central está entre la expresividad y la disciplina. Un lenguaje de plantillas lo bastante poderoso para gestionar páginas reales es lo bastante poderoso para contener lógica de negocio, y la comodidad de escribir «solo una condición más» en la plantilla es constante. El patrón funciona cuando tratas la plantilla como la generación tonta de un auxiliar inteligente: el auxiliar es código ordinario y probado, y la plantilla se mantiene cerca del marcado simple.

## Notas de implementación

- **Escapa por defecto.** Elige un motor que escape toda la salida a menos que se le indique explícitamente lo contrario, y revisa cada marcador «raw» o «unescaped» en la revisión de código.
- **Escapa según el contexto.** El texto dentro de un atributo HTML, una URL, un script o CSS necesita un escape distinto en cada caso. Conviene preferir los motores con escape sensible al contexto.
- **Usa auxiliares o modelos de vista.** Fowler recomienda un objeto auxiliar; Model-View-ViewModel llama a la misma idea modelo de vista. De cualquier forma, la plantilla pregunta y el auxiliar responde.
- **Prefiere las plantillas con verificación de tipos.** JSX, TSX, los template literals tipados y algunos motores compilados detectan los campos mal escritos al compilar y no en producción.
- **Usa parciales para la repetición.** Los fragmentos compartidos, como un bloque de dirección, pertenecen a plantillas parciales; el layout compartido de la página pertenece a una [Vista en dos pasos](../vista-en-dos-pasos/) o a una funcionalidad de layouts.
- **Prueba el auxiliar, toma snapshots de la plantilla.** La mayor parte de la lógica está en el auxiliar; unos cuantos snapshots de la salida detectan los cambios accidentales en el marcado.

## Usos conocidos

- JavaServer Pages (JSP), las Active Server Pages (ASP) clásicas y PHP son las formas originales de página de servidor del patrón.
- Razor en ASP.NET Core, ERB en Ruby on Rails, Jinja en los frameworks web de Python, Blade en Laravel y Thymeleaf en las aplicaciones de Spring son motores de plantillas de la misma familia.
- Mustache y Handlebars son motores «sin lógica» que restringen deliberadamente lo que pueden hacer las plantillas, imponiendo la disciplina del auxiliar.
- JSX en React, usado para el renderizado del lado del servidor, es una vista de plantilla incrustada en el lenguaje anfitrión con verificación de tipos y escape por defecto.

## Patrones relacionados

- [Vista de transformación](../vista-de-transformación/): la alternativa que recorre los datos de entrada en lugar de la plantilla de salida.
- [Vista en dos pasos](../vista-en-dos-pasos/): agrega un segundo paso de generación para el layout de todo el sitio; cada paso puede ser una vista de plantilla.
- [Controlador frontal](../controlador-frontal/): una fuente común del modelo y de la elección de plantilla.
- [Controlador de página](../controlador-de-página/): a menudo se empareja con una plantilla por página.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la vista de plantilla es una implementación común de la «vista» en el MVC del lado del servidor.
- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): la práctica más amplia de producir HTML en el servidor, con frecuencia mediante plantillas.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que impone la disciplina del auxiliar.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 14, «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Template View», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/templateView.html>
- Terence Parr, «Enforcing Strict Model-View Separation in Template Engines», Proceedings of the 13th International World Wide Web Conference (WWW 2004), ACM, 2004.
- Microsoft, «Layout in ASP.NET Core» (vistas y layouts de Razor). <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- Ruby on Rails Guides, «Layouts and Rendering in Rails». <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Mustache, «Logic-less templates». <https://mustache.github.io/>
- Pallets Projects, documentación de Jinja. <https://jinja.palletsprojects.com/>
- OWASP, «Cross Site Scripting Prevention Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- Wikipedia, «Web template system». <https://en.wikipedia.org/wiki/Web_template_system>
