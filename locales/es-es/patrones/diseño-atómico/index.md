---
title: Diseño atómico
slug: diseño-atómico
category: user-interface
kind: pattern
summary: Construye interfaces a partir de una jerarquía de componentes (átomos, moléculas, organismos, plantillas y páginas) para que un sistema de diseño crezca desde partes pequeñas y reutilizables hasta pantallas completas.
aliases:
  - Diseño web atómico
  - Atomic Design
  - Atomic Web Design
tags:
  - design-systems
  - components
  - frontend
  - ui-architecture
related:
  - compuesto
  - componentes-compuestos
  - componentes-contenedores-y-de-presentación
  - microfrontends
  - proveedor
  - componente-de-orden-superior
---
# Diseño atómico

## Resumen

El diseño atómico (Atomic Design) es una metodología para construir sistemas de diseño de interfaces, presentada por Brad Frost en 2013. Toma prestada una metáfora de la química: los átomos (elementos básicos como botones y campos de entrada) se combinan en moléculas (un campo de búsqueda), las moléculas en organismos (el encabezado de un sitio), los organismos se colocan en plantillas (layouts de página sin contenido real), y las plantillas se convierten en páginas cuando se vierte en ellas el contenido real. Los niveles les dan a quienes diseñan y a quienes desarrollan un vocabulario compartido y una dirección para la composición: partes pequeñas y genéricas abajo, pantallas específicas arriba.

## También conocido como

Diseño web atómico (atomic web design), el título del artículo original de Frost de 2013.

## Intención

Darle a un equipo una forma consistente de descomponer las interfaces en componentes reutilizables, de volver a componerlas en pantallas y de hablar sobre el resultado, para que el sistema de diseño y el producto avancen al mismo paso y no se reinvente el mismo botón en 14 tonos ligeramente distintos.

## Problema

Una tienda en línea hizo crecer su sitio durante seis años y cuatro rediseños. Una auditoría del front end encuentra 23 estilos de botón, 9 implementaciones distintas de la tarjeta de producto (una por cada equipo que necesitó una tarjeta de producto), tres cajas de búsqueda con distinto comportamiento de teclado y una página de checkout que usa un tamaño de fuente que no aparece en ningún otro sitio. Las personas diseñadoras entregan maquetas de página completa para cada funcionalidad; quienes desarrollan rebanan cada maqueta en marcado de un solo uso. Nadie puede decir cuál tarjeta es «la» tarjeta, así que el siguiente equipo construye una décima.

El coste aparece en todas partes. Un cambio del color de la marca lleva un sprint. Las correcciones de accesibilidad a la caja de búsqueda se aplican a una de las tres. Quienes diseñan y quienes desarrollan discuten sin entenderse porque «el mosaico de producto», «la tarjeta del artículo» y «ProductBox» son la misma cosa en tres vocabularios. Diseñar página por página produjo un montón de páginas, no un sistema.

Lo que le falta al equipo es un modelo de cómo se relacionan las piezas: qué partes son fundamentales, cuáles son combinaciones y cómo las combinaciones se convierten en pantallas.

## Contexto y fuerzas

- **Las interfaces se construyen con partes que se repiten.** Los mismos pocos elementos aparecen en cientos de lugares.
- **Las páginas son la unidad equivocada de diseño.** Los layouts responsivos, los muchos tamaños de pantalla y los frameworks de componentes hacen de la página fija una mala abstracción; las pantallas se ensamblan, no se dibujan.
- **La consistencia y la autonomía empujan en sentidos opuestos.** Los equipos quieren entregar sin esperar a un grupo central de diseño, pero las personas usuarias quieren un solo producto coherente.
- **Un lenguaje compartido reduce la fricción.** Quienes diseñan, quienes desarrollan y quienes gestionan el producto necesitan nombrar igual la misma cosa.
- **La abstracción tiene un precio.** Cada componente genérico es más difícil de cambiar que uno local, porque afecta a todos los que lo usan.
- **El contexto importa.** Un componente se ve bien o mal solo cuando lo ves con contenido real en un layout real.

## Solución

Organiza la interfaz en cinco niveles, cada uno construido a partir del de abajo:

- **Átomos**: los elementos con sentido más pequeños, como un botón, un campo de texto, una etiqueta, un precio, un ícono. En código, envuelven elementos nativos y aplican tokens de diseño (valores con nombre para el color, el espaciado, la tipografía). Debajo de los átomos están los propios tokens, que muchos sistemas de diseño tratan como una capa subatómica.
- **Moléculas**: grupos pequeños de átomos que funcionan juntos como una unidad con un solo trabajo, como un campo de búsqueda (etiqueta, campo de entrada y botón) o un selector de cantidad.
- **Organismos**: secciones más grandes y diferenciadas de una interfaz compuestas por moléculas y átomos, como el encabezado del sitio, una cuadrícula de productos o un resumen del checkout. En los organismos es donde los componentes empiezan a parecer partes reconocibles de un producto.
- **Plantillas**: layouts a nivel de página que colocan los organismos en una estructura, mostrando el esqueleto del contenido sin el contenido final. Una plantilla responde «qué va dónde» y se prueba con contenido representativo de longitud realista.
- **Páginas**: instancias específicas de las plantillas con contenido real y datos reales. En las páginas es donde pruebas si el sistema aguanta: nombres de producto largos, imágenes faltantes, resultados de búsqueda vacíos.

Frost insiste en que este es un modelo mental, no un proceso lineal. No diseñas primero todos los átomos y al final las páginas; te mueves entre niveles, descubriendo átomos al mirar las páginas y probando átomos al verlos en las páginas. Los participantes son los propios niveles, los tokens de diseño que están debajo de ellos y una biblioteca de patrones (un catálogo vivo, como Storybook o Pattern Lab) donde cada componente se puede ver y probar de forma aislada.

El diseño atómico es una disciplina de clasificación y composición para un sistema de diseño, no un patrón de diseño a nivel de código. Estructuralmente, que los componentes contengan componentes es el patrón [Compuesto](../compuesto/); el diseño atómico añade un vocabulario y reglas sobre qué nivel puede contener a cuál. También es distinto de los [Componentes contenedores y de presentación](../componentes-contenedores-y-de-presentación/), que dividen los componentes por responsabilidad (datos frente a visualización) y no por tamaño; los dos se combinan bien, con las páginas actuando como contenedores y todo lo de abajo como componentes de presentación.

## Estructura

```mermaid
flowchart BT
    Tokens["Design tokens: color, space, type"] --> Atoms
    Atoms["Atoms: Button, TextInput, Price, Thumbnail"] --> Molecules
    Molecules["Molecules: SearchField, ProductCard"] --> Organisms
    Organisms["Organisms: SiteHeader, ProductGrid"] --> Templates
    Templates["Templates: CatalogTemplate (layout slots)"] --> Pages
    Pages["Pages: CatalogPage (real data)"]
```

Cada nivel depende solo de los niveles de abajo. Los tokens alimentan a los átomos; los átomos no saben nada de las moléculas que los usan. Las plantillas definen espacios y aceptan organismos; las páginas obtienen los datos y rellenan las plantillas. Un cambio en un token o en un átomo se propaga hacia arriba a cada componente construido con él, y ese es justamente el punto: una corrección, aplicada en todas partes.

## Ejemplo

El catálogo de la tienda en React y TypeScript, un nivel a la vez. Los estilos viven en CSS que lee los tokens como propiedades personalizadas; aquí solo se muestra la estructura.

```tsx
// tokens.ts: the subatomic layer
export const tokens = {
  color: { brand: "#0b5fff", danger: "#c62828", text: "#1a1a1a" },
  space: { xs: "4px", sm: "8px", md: "16px", lg: "24px" },
  radius: { sm: "4px", md: "8px" },
} as const;

// atoms.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: "primary" | "secondary" };

export function Button({ variant = "primary", className = "", ...rest }: ButtonProps) {
  return <button className={`btn btn--${variant} ${className}`} {...rest} />;
}

export function TextInput(props: ComponentPropsWithoutRef<"input">) {
  return <input className="text-input" {...props} />;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function Price({ cents, compareAtCents }: { cents: number; compareAtCents?: number }) {
  return (
    <span className="price">
      {usd.format(cents / 100)}
      {compareAtCents !== undefined && compareAtCents > cents && (
        <s className="price__was">{usd.format(compareAtCents / 100)}</s>
      )}
    </span>
  );
}

export function Thumbnail({ src, alt }: { src?: string; alt: string }) {
  return src ? <img className="thumb" src={src} alt={alt} loading="lazy" /> : <div className="thumb thumb--empty" />;
}

export function Heading({ level, children }: { level: 2 | 3; children: ReactNode }) {
  const Tag = level === 2 ? "h2" : "h3";
  return <Tag className={`heading heading--${level}`}>{children}</Tag>;
}
```

Las moléculas combinan átomos alrededor de un solo trabajo. Son dueñas de pequeños pedazos de estado de interacción, pero no obtienen datos.

```tsx
// molecules.tsx
import { useId, useState, type FormEvent } from "react";
import { Button, Heading, Price, TextInput, Thumbnail } from "./atoms";

export function SearchField({ onSearch, initial = "" }: { onSearch: (q: string) => void; initial?: string }) {
  const [query, setQuery] = useState(initial);
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(query.trim());
  };
  return (
    <form role="search" className="search-field" onSubmit={submit}>
      <label htmlFor={id}>Search products</label>
      <TextInput id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Button type="submit">Search</Button>
    </form>
  );
}

export interface ProductSummary {
  sku: string;
  name: string;
  imageUrl?: string;
  priceCents: number;
  compareAtCents?: number;
  inStock: boolean;
}

export function ProductCard({ product, onAdd }: { product: ProductSummary; onAdd: (sku: string) => void }) {
  return (
    <article className="product-card">
      <Thumbnail src={product.imageUrl} alt={product.name} />
      <Heading level={3}>{product.name}</Heading>
      <Price cents={product.priceCents} compareAtCents={product.compareAtCents} />
      <Button disabled={!product.inStock} onClick={() => onAdd(product.sku)}>
        {product.inStock ? "Add to cart" : "Out of stock"}
      </Button>
    </article>
  );
}
```

Los organismos ensamblan moléculas en secciones reconocibles; la plantilla define los espacios del layout; la página conecta los datos reales. Solo la página sabe de dónde vienen los datos.

```tsx
// organisms.tsx
import type { ReactNode } from "react";
import { Heading } from "./atoms";
import { ProductCard, SearchField, type ProductSummary } from "./molecules";

export function SiteHeader({ cartCount, onSearch }: { cartCount: number; onSearch: (q: string) => void }) {
  return (
    <header className="site-header">
      <a href="/" className="site-header__logo">Northwind Outfitters</a>
      <SearchField onSearch={onSearch} />
      <a href="/cart" aria-label={`Cart, ${cartCount} items`}>Cart ({cartCount})</a>
    </header>
  );
}

export function ProductGrid({ title, products, onAdd }: {
  title: string;
  products: readonly ProductSummary[];
  onAdd: (sku: string) => void;
}) {
  return (
    <section className="product-grid" aria-label={title}>
      <Heading level={2}>{title}</Heading>
      {products.length === 0 ? (
        <p>No products match your search.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.sku}><ProductCard product={p} onAdd={onAdd} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}

// templates.tsx
export function CatalogTemplate({ header, sidebar, main }: { header: ReactNode; sidebar: ReactNode; main: ReactNode }) {
  return (
    <div className="catalog-layout">
      <div className="catalog-layout__header">{header}</div>
      <aside className="catalog-layout__sidebar">{sidebar}</aside>
      <main className="catalog-layout__main">{main}</main>
    </div>
  );
}

// pages/CatalogPage.tsx
import { useEffect, useState } from "react";

declare function fetchProducts(query: string): Promise<ProductSummary[]>;
declare function addToCart(sku: string): Promise<number>; // resolves the new cart count
declare function CategoryFilters(): ReactNode;

export function CatalogPage() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let current = true;
    fetchProducts(query).then((result) => { if (current) setProducts(result); });
    return () => { current = false; };
  }, [query]);

  const add = (sku: string) => void addToCart(sku).then(setCartCount);

  return (
    <CatalogTemplate
      header={<SiteHeader cartCount={cartCount} onSearch={setQuery} />}
      sidebar={<CategoryFilters />}
      main={<ProductGrid title={query ? `Results for "${query}"` : "All products"} products={products} onAdd={add} />}
    />
  );
}
```

Cada componente aparece en la biblioteca de patrones con estados representativos: el `ProductCard` con un nombre de 90 caracteres, sin imagen, en oferta y agotado. El equipo de checkout que necesita una tarjeta de producto ahora tiene una para reutilizar, y el color de la marca vive en un solo token.

## Cuándo usarlo

- Estás construyendo o rescatando un sistema de diseño compartido por varios equipos o productos.
- Quienes diseñan y quienes desarrollan necesitan un vocabulario compartido para las partes de la interfaz.
- Los mismos elementos de interfaz se repiten en muchas pantallas, y la inconsistencia es un problema visible.
- Trabajas con un framework de componentes (React, Vue, Angular, Svelte, Web Components) donde la composición es la unidad natural.
- Mantienes una biblioteca de patrones y quieres una forma consistente de organizarla.

## Cuándo no usarlo

- Una aplicación pequeña o un prototipo con un puñado de pantallas y una sola persona desarrollando. La taxonomía cuesta más de lo que ahorra.
- Cuando el equipo pasaría más tiempo debatiendo «¿esto es una molécula o un organismo?» que construyendo. Usa categorías más simples (primitivos, componentes, layouts) en su lugar.
- Cuando los componentes son de verdad de un solo uso y específicos del dominio. Forzarlos a niveles reutilizables crea abstracciones prematuras que nadie más usa.
- Como una estructura de carpetas de código que cada equipo debe seguir al pie de la letra. Los niveles describen relaciones; los directorios llamados `atoms/` y `molecules/` pueden convertirse en un estorbo cuando los componentes cambian de nivel.
- Cuando equipos independientes deben entregar con calendarios independientes y con pilas tecnológicas separadas. Los átomos compartidos ayudan, pero haz cumplir la consistencia mediante tokens y guías, como en los [Microfrontends](../microfrontends/), en lugar de con un solo árbol de componentes compartido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Vocabulario compartido para quienes diseñan y quienes desarrollan | Las fronteras entre niveles son difusas, y los debates de clasificación desperdician tiempo |
| Consistencia: una corrección en un átomo se aplica en todas partes | Los cambios a los componentes de bajo nivel tienen un radio de impacto amplio |
| Fomenta la reutilización y desalienta los componentes duplicados | Sobreabstracción: componentes genéricos con demasiadas props |
| La biblioteca de patrones hace que los componentes se puedan probar de forma aislada | Requiere propiedad y gobernanza continuas del sistema |
| Las plantillas y las páginas prueban los componentes con contenido realista | La metáfora química puede confundir a quienes llegan nuevos y a las partes interesadas |

La tensión central está entre la reutilización y el ajuste. Cuanto más genérico y de más bajo nivel es un componente, en más lugares se puede usar, y más difícil es cambiarlo sin romperle algo a alguien. El diseño atómico te empuja a encontrar el núcleo reutilizable, lo cual es correcto para los botones y los campos de entrada y a menudo incorrecto para un panel específico de una funcionalidad. Trata los niveles como una herramienta para pensar, mantén locales los componentes de verdad específicos hasta que aparezca un segundo uso, y deja que los tokens y unos cuantos átomos bien probados carguen la mayor parte de la consistencia.

## Notas de implementación

- **Empieza con un inventario de la interfaz.** Toma capturas de pantalla de cada botón, campo de entrada y tarjeta del producto y agrúpalos. Los duplicados que encuentres son tus primeros átomos y moléculas.
- **Primero los tokens.** Los valores de color, espaciado, tipografía, radio y movimiento como tokens con nombre, publicados en un formato que cada plataforma pueda consumir. El Design Tokens Community Group trabaja en un formato estándar.
- **Los átomos envuelven elementos nativos.** Deja pasar las props nativas (como hace `ComponentPropsWithoutRef<"button">`) para que los atributos de accesibilidad y los gestores de eventos funcionen sin casos especiales.
- **Mantén los datos fuera de los niveles bajos.** Los átomos, las moléculas y los organismos reciben props; las páginas obtienen los datos. Esto mantiene los componentes previsualizables y comprobables.
- **Documenta los estados, no solo los predeterminados.** Texto largo, vacío, cargando, error, deshabilitado, de derecha a izquierda y modo oscuro.
- **Usa la composición en lugar de la configuración.** Cuando a una molécula le crecen una docena de props booleanas, divídela, o expón espacios al estilo de los [Componentes compuestos](../componentes-compuestos/).
- **Versiona y gobierna.** Publica la biblioteca como un paquete versionado, escribe un registro de cambios y decide quién revisa los componentes nuevos.
- **Prueba en el nivel correcto.** Pruebas de regresión visual y de accesibilidad en la biblioteca de patrones para los átomos y las moléculas; pruebas de integración para las páginas.

## Usos conocidos

- Pattern Lab, una herramienta de código abierto para bibliotecas de patrones que mantienen Brad Frost, Dave Olsen y Brian Muenzenmeyer, está construida alrededor de los niveles atómicos.
- Storybook se usa mucho para catalogar componentes por nivel atómico, y Frost ha escrito sobre cómo combinar ambos.
- Muchos sistemas de diseño públicos organizan sus componentes en capas que reflejan los átomos, las moléculas y los organismos, aunque usen otros nombres (por ejemplo primitivos, componentes y patrones).

## Patrones relacionados

- [Compuesto](../compuesto/): el patrón estructural que está debajo, donde los componentes contienen componentes; el diseño atómico añade niveles y nombres.
- [Componentes compuestos](../componentes-compuestos/): una técnica para construir moléculas y organismos flexibles a partir de partes que cooperan.
- [Componentes contenedores y de presentación](../componentes-contenedores-y-de-presentación/): divide por responsabilidad; las páginas actúan como contenedores, y los niveles más bajos como componentes de presentación.
- [Proveedor](../proveedor/): proporciona los tokens del tema y el contexto compartido a cada nivel sin pasar props.
- [Componente de orden superior](../componente-de-orden-superior/): una forma más antigua de añadir comportamiento a los componentes de distintos niveles, hoy a menudo reemplazada por los hooks.
- [Microfrontends](../microfrontends/): front ends desplegados de forma independiente que pueden compartir átomos y tokens mientras son dueños de sus organismos y sus páginas.

## Referencias y lecturas adicionales

- Brad Frost, *Atomic Design*, autopublicado, 2016. Se puede leer gratis en línea. <https://atomicdesign.bradfrost.com/>
- Brad Frost, «Atomic Design Methodology», capítulo 2 de *Atomic Design*. <https://atomicdesign.bradfrost.com/chapter-2/>
- Brad Frost, «Atomic Web Design», bradfrost.com, 2013. El artículo original. <https://bradfrost.com/blog/post/atomic-web-design/>
- Brad Frost, «Atomic Design and Storybook», bradfrost.com. <https://bradfrost.com/blog/post/atomic-design-and-storybook/>
- Alla Kholmatova, *Design Systems: A practical guide to creating design languages for digital products*, Smashing Magazine, 2017. <https://www.smashingmagazine.com/design-systems-book/>
- Documentación de Pattern Lab. <https://patternlab.io/>
- Design Tokens Community Group, W3C. <https://www.designtokens.org/>
- Documentación de Storybook. <https://storybook.js.org/>
- Wikipedia, «Design system». <https://en.wikipedia.org/wiki/Design_system>
