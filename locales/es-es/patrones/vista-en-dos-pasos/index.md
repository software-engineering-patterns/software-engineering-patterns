---
title: Vista en dos pasos
slug: vista-en-dos-pasos
category: enterprise-application
kind: pattern
summary: "Genera una página en dos etapas: primero convierte los datos del dominio en una pantalla lógica y neutral respecto a la presentación, y luego convierte esa pantalla lógica en la salida final con formato."
aliases:
  - Vista de dos pasos
  - Generación en dos etapas
  - Two Step View
  - Two-Stage Rendering
tags:
  - web
  - presentation
  - rendering
  - theming
  - poeaa
related:
  - vista-de-plantilla
  - vista-de-transformación
  - controlador-frontal
  - modelo-vista-controlador
  - renderizado-del-lado-del-servidor
  - no-te-repitas
  - puente
---
# Vista en dos pasos

## Resumen

La vista en dos pasos divide la generación de la salida en dos etapas. La primera etapa toma los datos del dominio de una página y produce una pantalla lógica: una estructura que dice «aquí hay un título, una lista de campos, una tabla y dos acciones» sin ningún marcado. La segunda etapa toma cualquier pantalla lógica y la convierte en HTML (u otro formato) con el aspecto del sitio aplicado. Como la segunda etapa es compartida, un cambio en la apariencia del sitio ocurre en un solo lugar, y puedes reemplazarla por completo para otra marca u otro dispositivo.

## También conocido como

Generación en dos etapas (Two-Stage Rendering). Una versión más ligera, donde solo se comparte el marco de la página, aparece en los frameworks como layouts o páginas maestras.

## Intención

Separar la decisión de qué mostrar en cada página de la decisión de qué aspecto tiene cada página, para que la apariencia global pueda cambiar, o variar por marca o dispositivo, sin editar cada página.

## Problema

Una empresa de software vende un portal de pedidos de marca blanca a cadenas de restaurantes. Cada cadena recibe su propia identidad visual: una quiere tarjetas redondeadas y un tema oscuro, otra quiere tablas densas y su tipografía corporativa, y una tercera quiere una variante accesible de letra grande. El portal tiene unas cuarenta pantallas: menús, historial de pedidos, detalle del pedido, facturas, configuración de la cuenta, etcétera.

La primera versión usaba una [Vista de plantilla](../vista-de-plantilla/) por pantalla, con clases CSS que cambiaban por inquilino. Eso aguantó mientras las marcas solo diferían en los colores. Luego una cadena pidió el detalle del pedido como un layout de tarjetas a dos columnas en lugar de una tabla, y otra pidió que cada botón de «peligro» llevara un paso de confirmación y otra redacción. El equipo de desarrollo empezó a agregar `if tenant === ...` a las plantillas. Pronto había cuarenta plantillas, cada una con tres ramas, y un solo cambio en cómo se genera la etiqueta de un campo (para corregir un bug de accesibilidad, digamos) implicaba editar más de cien lugares.

La duplicación es estructural. Cada plantilla mezcla dos cosas: qué información pertenece a la pantalla de detalle del pedido, y cómo presenta este inquilino un campo, una tabla o un botón. Esas preocupaciones cambian por razones distintas y a ritmos distintos.

## Contexto y fuerzas

- **El aspecto global cambia a menudo.** Los rediseños, los cambios de marca, las correcciones de accesibilidad y los inquilinos nuevos afectan a cada página.
- **El contenido de la página cambia por funcionalidad.** Los campos y las acciones de una pantalla los deciden los equipos de producto, independientemente del estilo.
- **Varias apariencias.** Las marcas, los dispositivos o los formatos de salida necesitan generaciones distintas de la misma pantalla lógica.
- **La consistencia es un requisito.** Cada tabla, formulario y botón debería tener el mismo aspecto y comportamiento en todo el sitio.
- **La abstracción limita la expresividad.** Un vocabulario de pantalla lógica solo puede expresar lo que pongas en él; las páginas inusuales lo presionan.
- **[No te repitas](../no-te-repitas/).** Copiar las decisiones de presentación en cada página garantiza que diverjan.

## Solución

Genera la salida en dos pasadas con una representación intermedia entre ellas.

1. **Primera etapa (por pantalla)**: toma los datos del dominio de esta página y construye una pantalla lógica hecha de elementos orientados a la presentación pero sin formato: título de la página, secciones, listas de campos, tablas, botones, avisos. Hay una transformación de primera etapa por cada pantalla.
2. **Segunda etapa (compartida)**: toma cualquier pantalla lógica y la genera en el formato final. Hay un renderizador de segunda etapa por apariencia (por marca, dispositivo o formato), compartido por todas las pantallas.

Los participantes son:

- **Modelo de dominio o datos de la vista**: lo que cargó el controlador.
- **Vista de primera etapa**: código o plantilla específica de la página que produce la pantalla lógica.
- **Pantalla lógica**: el modelo intermedio. Su vocabulario es la decisión de diseño crucial.
- **Renderizador de segunda etapa**: convierte los elementos lógicos en salida. Reemplazarlo cambia el aspecto de todo el sitio.

Cualquiera de las dos etapas puede construirse como una [Vista de plantilla](../vista-de-plantilla/) o una [Vista de transformación](../vista-de-transformación/). Los ejemplos originales de Fowler usan XSLT para ambas etapas, y también muestran una versión con plantillas para la primera etapa. El rasgo distintivo es la pantalla lógica intermedia, no la tecnología.

Compara esto con la conocida funcionalidad de layouts de frameworks como Rails, Razor y Jinja. Un layout envuelve cada página en un marco compartido (encabezado, navegación, pie de página), lo que elimina la duplicación del marco pero deja el marcado interno de cada página en su propia plantilla. La vista en dos pasos va más allá: el interior de cada página también se expresa en términos lógicos y lo formatea la etapa compartida.

## Estructura

```mermaid
flowchart LR
    D1[Order data] --> S1a[Order detail screen]
    D2[Invoice data] --> S1b[Invoice screen]
    S1a --> L[(Logical screen)]
    S1b --> L
    L --> S2a[Default renderer]
    L --> S2b[Compact brand renderer]
    L --> S2c[Large-print renderer]
    S2a --> H[HTML]
    S2b --> H
    S2c --> H
```

Cada vista de primera etapa conoce el contenido de una pantalla y nada del marcado. Cada renderizador de segunda etapa sabe dibujar cada tipo de elemento lógico y nada de pedidos ni de facturas. La cantidad de cosas por escribir es pantallas más renderizadores, en lugar de pantallas por apariencias.

## Ejemplo

El vocabulario de la pantalla lógica es una pequeña unión discriminada. La primera etapa de la página de detalle del pedido lo construye a partir de los datos del dominio; la segunda etapa genera cualquier pantalla.

```typescript
// The logical screen: what to show, never how.
type Element =
  | { kind: "section"; heading: string; children: Element[] }
  | { kind: "fields"; items: { label: string; value: string; emphasis?: boolean }[] }
  | { kind: "table"; columns: { header: string; numeric?: boolean }[]; rows: string[][] }
  | { kind: "notice"; tone: "info" | "warning"; text: string }
  | { kind: "actions"; items: { label: string; href: string; style: "primary" | "secondary" | "danger" }[] };

interface LogicalScreen {
  title: string;
  breadcrumbs: { label: string; href: string }[];
  body: Element[];
}

// Domain data for this page.
interface Order {
  id: string;
  placedAt: Date;
  status: "placed" | "preparing" | "ready" | "delivered" | "canceled";
  location: string;
  lines: { name: string; quantity: number; priceCents: number }[];
  totalCents: number;
  canCancel: boolean;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

// First stage: one function per screen, domain data in, logical screen out.
export function orderDetailScreen(order: Order): LogicalScreen {
  const body: Element[] = [];
  if (order.status === "canceled") {
    body.push({ kind: "notice", tone: "warning", text: "This order was canceled and will not be charged." });
  }
  body.push(
    {
      kind: "section",
      heading: "Summary",
      children: [{
        kind: "fields",
        items: [
          { label: "Order", value: order.id },
          { label: "Placed", value: order.placedAt.toLocaleString("en-US") },
          { label: "Location", value: order.location },
          { label: "Status", value: order.status, emphasis: true },
        ],
      }],
    },
    {
      kind: "section",
      heading: "Items",
      children: [{
        kind: "table",
        columns: [{ header: "Item" }, { header: "Qty", numeric: true }, { header: "Price", numeric: true }],
        rows: [
          ...order.lines.map((l) => [l.name, String(l.quantity), money(l.quantity * l.priceCents)]),
          ["Total", "", money(order.totalCents)],
        ],
      }],
    },
    {
      kind: "actions",
      items: [
        { label: "Reorder", href: `/orders/${order.id}/reorder`, style: "primary" },
        ...(order.canCancel
          ? [{ label: "Cancel order", href: `/orders/${order.id}/cancel`, style: "danger" as const }]
          : []),
      ],
    },
  );
  return {
    title: `Order ${order.id}`,
    breadcrumbs: [{ label: "Orders", href: "/orders" }],
    body,
  };
}
```

La segunda etapa es una interfaz con un método por tipo de elemento. Un renderizador base gestiona el marco y el despacho; las marcas sobrescriben solo los elementos que generan de forma distinta.

```typescript
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Brand { name: string; stylesheet: string; logoUrl: string }

class DefaultRenderer {
  constructor(protected readonly brand: Brand) {}

  render(screen: LogicalScreen): string {
    const crumbs = screen.breadcrumbs.map((b) => `<a href="${esc(b.href)}">${esc(b.label)}</a>`).join(" / ");
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(screen.title)} | ${esc(this.brand.name)}</title>
<link rel="stylesheet" href="${esc(this.brand.stylesheet)}"></head>
<body>
<header><img src="${esc(this.brand.logoUrl)}" alt="${esc(this.brand.name)}"><nav>${crumbs}</nav></header>
<main><h1>${esc(screen.title)}</h1>${this.all(screen.body)}</main>
</body>
</html>`;
  }

  protected all(elements: Element[]): string {
    return elements.map((e) => this.element(e)).join("\n");
  }

  protected element(e: Element): string {
    switch (e.kind) {
      case "section": return this.section(e);
      case "fields": return this.fields(e);
      case "table": return this.table(e);
      case "notice": return this.notice(e);
      case "actions": return this.actions(e);
    }
  }

  protected section(e: Extract<Element, { kind: "section" }>): string {
    return `<section><h2>${esc(e.heading)}</h2>${this.all(e.children)}</section>`;
  }

  protected fields(e: Extract<Element, { kind: "fields" }>): string {
    const rows = e.items.map((f) =>
      `<dt>${esc(f.label)}</dt><dd>${f.emphasis ? `<strong>${esc(f.value)}</strong>` : esc(f.value)}</dd>`);
    return `<dl class="fields">${rows.join("")}</dl>`;
  }

  protected table(e: Extract<Element, { kind: "table" }>): string {
    const head = e.columns.map((c) => `<th scope="col"${c.numeric ? ' class="num"' : ""}>${esc(c.header)}</th>`).join("");
    const body = e.rows
      .map((r) => `<tr>${r.map((cell, i) => `<td${e.columns[i]?.numeric ? ' class="num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  protected notice(e: Extract<Element, { kind: "notice" }>): string {
    return `<p class="notice notice-${e.tone}" role="${e.tone === "warning" ? "alert" : "status"}">${esc(e.text)}</p>`;
  }

  protected actions(e: Extract<Element, { kind: "actions" }>): string {
    return `<div class="actions">${e.items
      .map((a) => `<a class="button button-${a.style}" href="${esc(a.href)}">${esc(a.label)}</a>`)
      .join("")}</div>`;
  }
}

// A brand that wants tables as stacked cards and a confirmation step on dangerous actions.
class CardBrandRenderer extends DefaultRenderer {
  protected override table(e: Extract<Element, { kind: "table" }>): string {
    const cards = e.rows.map((r) =>
      `<div class="card">${r.map((cell, i) => `<p><span>${esc(e.columns[i]?.header ?? "")}</span> ${esc(cell)}</p>`).join("")}</div>`);
    return `<div class="cards">${cards.join("")}</div>`;
  }

  protected override actions(e: Extract<Element, { kind: "actions" }>): string {
    return super.actions({
      ...e,
      items: e.items.map((a) => (a.style === "danger" ? { ...a, href: `${a.href}?confirm=1` } : a)),
    });
  }
}
```

El controlador elige el renderizador según el inquilino y ejecuta ambas etapas.

```typescript
declare function loadOrder(id: string): Promise<Order>;
declare function brandFor(tenantId: string): { brand: Brand; layout: "default" | "cards" };

export async function showOrder(tenantId: string, orderId: string): Promise<string> {
  const { brand, layout } = brandFor(tenantId);
  const renderer = layout === "cards" ? new CardBrandRenderer(brand) : new DefaultRenderer(brand);
  const screen = orderDetailScreen(await loadOrder(orderId));
  return renderer.render(screen);
}
```

Corregir un bug de accesibilidad en el marcado de las listas de campos ahora es un solo cambio en `fields`, y cada pantalla de cada inquilino lo recibe. Un inquilino nuevo es una subclase nueva del renderizador, que normalmente sobrescribe dos o tres métodos. La función de primera etapa es una función pura del pedido y se puede probar verificando datos simples, sin analizar HTML.

## Cuándo usarlo

- Una aplicación atiende a varias marcas, inquilinos, dispositivos o formatos de salida que deben compartir contenido pero difieren en la presentación.
- Esperas rediseños de todo el sitio o revisiones de accesibilidad y quieres que sean un solo cambio, no cuarenta.
- Las pantallas se construyen con un vocabulario reconocible de elementos (formularios, listas de campos, tablas, avisos, acciones), como en las herramientas de back office y los portales.
- Quieres una consistencia visual fuerte impuesta por construcción y no por revisión.
- Los equipos que construyen pantallas no deberían necesitar conocer los detalles del marcado o del estilo.

## Cuándo no usarlo

- Un sitio de una sola marca cuyas páginas solo comparten encabezado y pie de página. Un layout del framework (una forma parcial de este patrón) te da la mayor parte del beneficio sin nada del coste.
- Páginas de marketing o editoriales donde cada página se diseña de forma individual; un vocabulario lógico fijo chocará con quienes diseñan.
- Aplicaciones interactivas ricas ya construidas con componentes de UI reutilizables. Una biblioteca de componentes cumple el papel de la segunda etapa, y agregar otro modelo intermedio la duplica.
- Cuando no logran ponerse de acuerdo en un vocabulario lógico. Si cada pantalla nueva necesita un tipo de elemento nuevo, la abstracción no se está pagando sola.
- Generar árboles de contenido arbitrarios cuya forma la determinan los datos. Ese es terreno de la [Vista de transformación](../vista-de-transformación/), aunque puede servir como cualquiera de las dos etapas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El aspecto global cambia en un solo lugar | Un modelo intermedio extra que diseñar, aprender y mantener |
| Varias apariencias cuestan pantallas más renderizadores, no pantallas por apariencias | El vocabulario lógico limita lo que pueden expresar las páginas |
| Consistencia visual fuerte y automática | Las páginas que necesitan un diseño único requieren vías de escape |
| Las vistas de primera etapa son datos puros y fáciles de probar | Dos pasadas cuestan algo de rendimiento y de memoria |
| Quienes construyen pantallas no necesitan conocer el marcado | La depuración abarca dos etapas; el HTML final no se ve en ninguna |

La tensión central está entre la consistencia y la expresividad. La pantalla lógica es un contrato: mientras las páginas quepan en él, obtienes gratis la consistencia y los cambios de marca baratos. Cada página que no cabe obliga a elegir entre ampliar el vocabulario (lo que hace más grande cada renderizador) y agregar una vía de escape (lo que reintroduce el marcado por página). Diseña el vocabulario a partir de las páginas que realmente tienes, mantenlo pequeño y acepta unas cuantas vías de escape en lugar de un tipo de elemento por pantalla.

## Notas de implementación

- **Diseña el vocabulario a partir de pantallas reales.** Haz una lista de los elementos que usan tus páginas existentes; normalmente encontrarás de diez a veinte.
- **Mantén semántica la pantalla lógica.** «Acción peligrosa» está bien; «botón rojo» es la segunda etapa filtrándose a la primera.
- **Usa switches exhaustivos.** Una unión discriminada con un `switch` sobre `kind` hace que el compilador encuentre cada renderizador al que le falta un elemento nuevo.
- **Ofrece con moderación una vía de escape en bruto.** Un elemento que lleva HTML fiable ya generado permite que existan páginas inusuales, pero cada uso debería revisarse.
- **Escapa solo en la segunda etapa.** La pantalla lógica lleva cadenas simples; el renderizador las escapa una vez para su formato de salida.
- **Considera los componentes como segunda etapa.** En la generación del lado del servidor basada en componentes, una biblioteca de componentes de layout puede cumplir el papel de la segunda etapa, mientras que las funciones de primera etapa devuelven las props de los componentes.

## Usos conocidos

- Los ejemplos de PoEAA de Fowler implementan ambas etapas con XSLT y también con plantillas JSP, convirtiendo un XML de «pantalla» lógica en HTML.
- Apache Cocoon, un framework de publicación XML, construía las páginas como pipelines XML que terminaban en serializadores específicos del formato, a menudo con una hoja de estilo de presentación aparte aplicada al contenido lógico.
- Las funcionalidades de layouts de los frameworks, como los layouts de Rails, los layouts de Razor y la herencia de plantillas de Jinja, implementan la mitad del patrón correspondiente al marco compartido.
- Las bibliotecas de componentes de los sistemas de diseño en aplicaciones generadas en el servidor a menudo actúan como la segunda etapa compartida, con páginas compuestas solo por componentes de la biblioteca.

## Patrones relacionados

- [Vista de plantilla](../vista-de-plantilla/): puede implementar cualquiera de las dos etapas; por sí sola deja las decisiones de presentación en cada página.
- [Vista de transformación](../vista-de-transformación/): puede implementar cualquiera de las dos etapas y es la opción natural cuando la pantalla lógica es un árbol.
- [Controlador frontal](../controlador-frontal/): un lugar conveniente para elegir el renderizador de segunda etapa por inquilino o dispositivo.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la vista en dos pasos refina la «vista» en una vista lógica y una vista de presentación.
- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): el contexto más amplio en el que operan estos patrones de generación.
- [Puente](../puente/): la misma idea de separar una abstracción (la pantalla lógica) de implementaciones intercambiables (los renderizadores).
- [No te repitas](../no-te-repitas/): el principio detrás de mover la presentación a una sola etapa compartida.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 14, «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Two Step View», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/twoStepView.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003 (Composite View, un enfoque relacionado para ensamblar páginas).
- Oracle, «Core J2EE Patterns: Composite View». <https://www.oracle.com/java/technologies/composite-view.html>
- Ruby on Rails Guides, «Layouts and Rendering in Rails». <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Microsoft, «Layout in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- W3C, «XSL Transformations (XSLT) Version 3.0». <https://www.w3.org/TR/xslt-30/>
- Andy Hunt y Dave Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999 (el principio DRY).
