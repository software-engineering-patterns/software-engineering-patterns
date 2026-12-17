---
title: Componentes compuestos
slug: componentes-compuestos
category: user-interface
kind: pattern
summary: Un conjunto de componentes que funcionan juntos como un solo widget, compartiendo estado implícito a través de su padre para que quien los usa componga el marcado con libertad sin conectar ese estado a mano.
aliases:
  - Patrón de componentes compuestos
  - Compound Components
  - Compound Component Pattern
tags:
  - react
  - components
  - composition
  - accessibility
related:
  - proveedor
  - render-props
  - componente-de-orden-superior
  - compuesto
  - mediador
  - componentes-contenedores-y-de-presentación
  - diseño-atómico
---
# Componentes compuestos

## Resumen

Los componentes compuestos son un grupo de componentes diseñados para usarse juntos, como `Tabs`, `Tabs.List`, `Tabs.Tab` y `Tabs.Panel`. El padre es dueño del estado compartido (qué pestaña está seleccionada) y lo pone a disposición de sus hijos, normalmente mediante un contexto, para que quien los usa pueda colocar las piezas en cualquier orden y anidarlas dentro de cualquier marcado sin ir pasando ese estado. Los elementos HTML `<select>` y `<option>` son la analogía clásica: ninguno hace mucho por sí solo, y juntos forman un solo control.

## También conocido como

Patrón de componentes compuestos (Compound Component Pattern). Las bibliotecas a menudo describen el resultado como una API «componible» o «basada en la anatomía», donde cada parte con nombre de un widget es su propio componente.

## Intención

Darle a un widget de varias partes una API declarativa y flexible dividiéndolo en componentes que cooperan y comparten estado de forma implícita, para que quienes lo usan controlen la estructura y el layout mientras el widget controla el comportamiento.

## Problema

Considera la página de detalle de producto de una tienda en línea. Debajo de las fotos hay una tira de pestañas: Descripción, Especificaciones, Reseñas (con una insignia con el recuento) y Envíos y devoluciones. La primera implementación es un solo componente configurado mediante props:

```tsx
<ProductTabs
  tabs={[
    { id: "description", label: "Description", content: <Description /> },
    { id: "specs", label: "Specifications", content: <SpecTable /> },
    { id: "reviews", label: "Reviews", badge: 128, content: <Reviews /> },
  ]}
  defaultTab="description"
/>
```

Funciona hasta que la gente empieza a usarlo. Marketing quiere que un enlace de «Guía de tallas» esté dentro de la tira de pestañas sin ser una pestaña. El diseño móvil quiere los paneles encima de una tira de pestañas fija. Un equipo quiere la pestaña de Reseñas deshabilitada hasta que carguen las reseñas. Otro quiere un ícono antes de una etiqueta y un tooltip en otra. Cada petición se convierte en otra prop: `tabsPosition`, `extraTabListContent`, `disabled`, `icon`, `renderLabel`, `tooltip`. Después de un año, el componente tiene 20 props, un objeto de configuración que refleja el marcado que genera y una función de «dibujar todo» llena de condiciones.

A esto a veces se le llama un «apropcalipsis». El componente es dueño tanto del comportamiento (selección, navegación con teclado, atributos ARIA) como de la estructura (qué va dónde), y cada variación estructural se filtra hacia sus props. Lo que quienes lo usan quieren en realidad es escribir el marcado ellos mismos y que el comportamiento venga incluido.

## Contexto y fuerzas

- **El comportamiento es compartido y delicado.** La selección, la gestión del foco, la navegación con las flechas y los roles y atributos de [WAI-ARIA](https://en.wikipedia.org/wiki/WAI-ARIA) deben ser correctos en todos los lugares donde aparece el widget.
- **La estructura varía en cada uso.** El orden, los envoltorios, los elementos extra, los íconos y el layout difieren de una página a otra.
- **Los objetos de configuración escalan mal.** Cada necesidad estructural se convierte en una prop, y las props empiezan a describir marcado.
- **Las piezas necesitan estado compartido sin conexiones visibles.** Pasar `selectedId` y `onSelect` a mano a cada pestaña es repetitivo y propenso a errores.
- **Las partes no deben usarse solas.** Un `Tab` fuera de un `Tabs` es un bug, y debería fallar de forma ruidosa.
- **El estado implícito es más difícil de descubrir.** Quienes lo usan no pueden ver en las props de `Tab` de dónde viene su estado de selección.

## Solución

Divide el widget en un padre y un conjunto de partes con nombre.

Los participantes son:

- **Componente raíz** (`Tabs`): es dueño del estado compartido, admite tanto el uso controlado (`value` y `onValueChange`) como el no controlado (`defaultValue`), genera IDs y publica todo mediante un contexto privado. Dibuja sus hijos sin cambios.
- **Componentes parte** (`Tabs.List`, `Tabs.Tab`, `Tabs.Panel`): cada uno lee el contexto compartido y dibuja una pieza del widget con el comportamiento y los atributos de accesibilidad correctos. Cada uno lanza un error claro si se usa fuera de una raíz.
- **Contexto compartido**: el canal privado entre la raíz y las partes. No se exporta, así que la única forma de llegar al estado es a través de las partes (o de un hook exportado a propósito).
- **Marcado de quien lo usa**: coloca las partes y cualquier otro elemento con libertad.

Las implementaciones anteriores recorrían `props.children` con `React.Children.map` e inyectaban props con `cloneElement`. Eso solo funciona con los hijos directos, así que envolver un `Tab` en un tooltip lo rompe. La forma basada en contexto que se muestra aquí permite que las partes aparezcan a cualquier profundidad, y por eso hoy es el enfoque estándar.

Estructuralmente, la raíz actúa como un pequeño [Mediador](../mediador/) para sus partes: las pestañas y los paneles nunca hablan entre sí, solo con el estado compartido. El patrón [Proveedor](../proveedor/) es el mecanismo; los componentes compuestos son el diseño de API construido encima de él.

## Estructura

```mermaid
flowchart TD
    Root["Tabs (state: selected value, ids)"] -- private context --> List[Tabs.List]
    Root -- private context --> T1[Tabs.Tab value=description]
    Root -- private context --> T2[Tabs.Tab value=reviews]
    Root -- private context --> P1[Tabs.Panel value=description]
    Root -- private context --> P2[Tabs.Panel value=reviews]
    List --> T1
    List --> T2
    List --> Link[Size guide link: plain markup]
```

Quien lo usa escribe el árbol. La raíz está arriba y publica el estado mediante el contexto. Las pestañas y los paneles pueden anidarse dentro de cualquier envoltorio, en cualquier orden, junto a elementos ordinarios. Cada parte toma del contexto lo que necesita: una pestaña sabe si está seleccionada y cómo seleccionarse; un panel sabe si está visible y qué pestaña lo etiqueta.

## Ejemplo

La raíz y el contexto privado.

```tsx
import { createContext, useCallback, useContext, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

interface TabsContextValue {
  selected: string;
  select: (value: string) => void;
  tabId: (value: string) => string;
  panelId: (value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(part: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<Tabs.${part}> must be rendered inside <Tabs>`);
  return ctx;
}

type TabsProps = { children: ReactNode; className?: string } & (
  | { value: string; onValueChange: (value: string) => void; defaultValue?: never }
  | { defaultValue: string; value?: never; onValueChange?: (value: string) => void }
);

function Tabs({ children, className, ...props }: TabsProps) {
  const [internal, setInternal] = useState(props.defaultValue ?? "");
  const controlled = props.value !== undefined;
  const selected = props.value ?? internal;
  const { onValueChange } = props;
  const baseId = useId();

  const select = useCallback(
    (value: string) => {
      if (!controlled) setInternal(value);
      onValueChange?.(value);
    },
    [controlled, onValueChange],
  );

  const ctx: TabsContextValue = {
    selected,
    select,
    tabId: (v) => `${baseId}-tab-${v}`,
    panelId: (v) => `${baseId}-panel-${v}`,
  };

  return (
    <TabsContext.Provider value={ctx}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}
```

Las partes. `List` gestiona la navegación con las flechas siguiendo las WAI-ARIA Authoring Practices para pestañas; `Tab` y `Panel` conectan los roles y los IDs.

```tsx
function List({ children, label }: { children: ReactNode; label: string }) {
  useTabsContext("List");
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])') ?? []);
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const next =
      event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
      : event.key === "ArrowLeft" ? tabs[(index - 1 + tabs.length) % tabs.length]
      : event.key === "Home" ? tabs[0]
      : event.key === "End" ? tabs[tabs.length - 1]
      : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.click(); // automatic activation: focusing a tab selects it
  };

  return (
    <div role="tablist" aria-label={label} ref={ref} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

function Tab({ value, disabled, children }: { value: string; disabled?: boolean; children: ReactNode }) {
  const { selected, select, tabId, panelId } = useTabsContext("Tab");
  const isSelected = selected === value;
  return (
    <button
      type="button"
      role="tab"
      id={tabId(value)}
      aria-controls={panelId(value)}
      aria-selected={isSelected}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={() => select(value)}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }: { value: string; children: ReactNode }) {
  const { selected, tabId, panelId } = useTabsContext("Panel");
  return (
    <div role="tabpanel" id={panelId(value)} aria-labelledby={tabId(value)} hidden={selected !== value} tabIndex={0}>
      {selected === value ? children : null}
    </div>
  );
}

const TabsNamespace = Object.assign(Tabs, { List, Tab, Panel });
export { TabsNamespace as Tabs };
```

Ahora la página de producto escribe su propia estructura. El enlace de la guía de tallas está dentro de la tira de pestañas, la pestaña de Reseñas está deshabilitada hasta que carga el recuento, y un tooltip envuelve una pestaña sin romper nada, porque las partes encuentran su estado mediante el contexto y no mediante su posición.

```tsx
export function ProductDetails({ product, reviewCount }: { product: Product; reviewCount: number | null }) {
  return (
    <Tabs defaultValue="description" className="product-tabs">
      <Tabs.List label="Product information">
        <Tabs.Tab value="description">Description</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tooltip content="Verified purchases only">
          <Tabs.Tab value="reviews" disabled={reviewCount === null}>
            Reviews {reviewCount !== null && <span className="badge">{reviewCount}</span>}
          </Tabs.Tab>
        </Tooltip>
        <Tabs.Tab value="shipping">Shipping and Returns</Tabs.Tab>
        <a href={`/size-guide/${product.category}`} className="tabs__aside">Size guide</a>
      </Tabs.List>

      <Tabs.Panel value="description"><Description html={product.descriptionHtml} /></Tabs.Panel>
      <Tabs.Panel value="specs"><SpecTable specs={product.specs} /></Tabs.Panel>
      <Tabs.Panel value="reviews"><Reviews productId={product.id} /></Tabs.Panel>
      <Tabs.Panel value="shipping"><ShippingPolicy region="us" /></Tabs.Panel>
    </Tabs>
  );
}

interface Product { id: string; category: string; descriptionHtml: string; specs: Record<string, string> }
declare function Tooltip(props: { content: string; children: ReactNode }): ReactNode;
declare function Description(props: { html: string }): ReactNode;
declare function SpecTable(props: { specs: Record<string, string> }): ReactNode;
declare function Reviews(props: { productId: string }): ReactNode;
declare function ShippingPolicy(props: { region: string }): ReactNode;
```

Una página que necesita sincronizar la pestaña seleccionada con la URL usa la forma controlada, `<Tabs value={tab} onValueChange={setTab}>`, y nada más cambia. El comportamiento con el teclado, los roles y la conexión de IDs son iguales en todas las páginas, y ninguna de las peticiones estructurales del problema necesitó una prop nueva.

## Cuándo usarlo

- Un widget tiene varias partes distintas (disparador, lista, elemento, panel, encabezado) y quienes lo usan necesitan colocarlas de formas distintas.
- Las partes comparten estado que quienes lo usan no deberían tener que conectar: selección, abierto o cerrado, elemento con el foco, paso activo.
- Estás construyendo un sistema de diseño o una biblioteca de componentes donde la flexibilidad del layout importa más que un punto de llamada mínimo.
- El comportamiento de accesibilidad (roles, gestión del teclado, foco) es sutil y debe implementarse una vez y reutilizarse correctamente.
- Una API basada en un objeto de configuración ha acumulado props que describen marcado en lugar de comportamiento.

## Cuándo no usarlo

- El widget tiene un layout fijo y pocas opciones. Un solo componente con props simples es más fácil de usar y de documentar.
- Quienes lo usan necesitan el estado compartido para dibujar una salida arbitraria. Una API de [Render props](../render-props/) o un hook que devuelva el estado es más directo.
- Las partes tendrían sentido por sí solas. Si una «parte» es útil fuera del padre, es simplemente un componente.
- Los datos son una lista larga y uniforme que se describe mejor como un array (por ejemplo, 200 filas de una tabla). Usa una prop de datos y un dibujador de filas.
- El equipo no tolera el acoplamiento implícito. Las partes compuestas dependen de un ancestro que sus props no mencionan.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quienes lo usan controlan la estructura, el orden y los envoltorios con marcado simple | Más componentes que aprender y documentar que un solo componente configurable |
| El comportamiento y la accesibilidad viven en un solo lugar y se mantienen consistentes | Las partes dependen de forma implícita de un ancestro, que las props no revelan |
| Evita la explosión de props por variaciones estructurales | Las composiciones inválidas (un panel sin pestaña) son posibles y solo se detectan en tiempo de ejecución |
| Las partes se pueden envolver y anidar en cualquier lugar cuando se usa contexto | Un cambio en el valor del contexto hace que todas las partes se vuelvan a dibujar; los widgets grandes pueden necesitar memoización |
| Admite el uso controlado y el no controlado con las mismas partes | Los árboles dibujados en el servidor o analizados de forma estática no siempre pueden saber qué partes existen |

La tensión central está entre la flexibilidad y la guía. Un solo componente configurable les dice a quienes lo usan exactamente qué es posible, y sus props son una lista completa y tipada de opciones; pero cada layout nuevo necesita una prop nueva. Los componentes compuestos le entregan el layout a quien los usa y conservan solo el comportamiento, lo que acaba con la explosión de props, a cambio de una API que se aprende con ejemplos y no con una sola tabla de props. La mayoría de las bibliotecas de componentes maduras se han decidido por los componentes compuestos para los widgets interactivos y por las props simples para los sencillos.

## Notas de implementación

- **Usa contexto, no `cloneElement`.** `React.Children.map` con `cloneElement` solo alcanza a los hijos directos y se rompe en cuanto alguien envuelve una parte. La documentación de React ahora lo enumera entre las APIs heredadas.
- **Falla de forma ruidosa fuera de la raíz.** La protección de `useTabsContext` convierte un confuso `undefined` en un mensaje de error claro.
- **Admite los modos controlado y no controlado.** Sigue la misma convención que las entradas de formulario: `value` con `onValueChange`, o `defaultValue` solo.
- **Genera los IDs con `useId`.** Es estable entre el dibujado en el servidor y en el cliente, lo que necesitan atributos ARIA como `aria-controls`.
- **Sigue las WAI-ARIA Authoring Practices.** Especifican los roles, los estados y el comportamiento con el teclado para pestañas, acordeones, menús y listas de selección. Cópialos, no improvises.
- **Expón un espacio de nombres.** `Object.assign(Tabs, { List, Tab, Panel })` le da autocompletado a `Tabs.Tab`. Algunas bibliotecas exportan nombres separados (`TabsList`, `TabsTrigger`) en su lugar, lo que funciona mejor con el tree-shaking y con los componentes de servidor.
- **Prueba la composición.** Dibuja un marcado realista con envoltorios y después contrólalo con eventos de teclado como lo haría una persona usuaria.

## Usos conocidos

- Radix UI Primitives construye cada widget a partir de partes con nombre, como `Tabs.Root`, `Tabs.List`, `Tabs.Trigger` y `Tabs.Content`.
- Headless UI y Reach UI exponen los menús, las listas de selección y las pestañas como componentes compuestos.
- Los `<Routes>` y `<Route>` de React Router cooperan de forma parecida.
- Vue logra el mismo efecto con `provide` e `inject` más slots, y Svelte con su API de contexto.
- Los elementos HTML `<select>`/`<option>` y `<table>`/`<tr>`/`<td>` son los propios componentes compuestos de la plataforma.

## Patrones relacionados

- [Proveedor](../proveedor/): el mecanismo de contexto que los componentes compuestos usan internamente para compartir estado.
- [Render props](../render-props/): comparte el estado con una sola función que aporta quien llama en lugar de con un conjunto de partes con nombre.
- [Componente de orden superior](../componente-de-orden-superior/): una forma más antigua de inyectar estado compartido, poco adecuada para widgets de varias partes.
- [Compuesto](../compuesto/): el árbol de padre y partes que forman los componentes compuestos, con un trato uniforme del todo.
- [Mediador](../mediador/): la raíz coordina las partes para que nunca se hagan referencia entre sí.
- [Componentes contenedores y de presentación](../componentes-contenedores-y-de-presentación/): las partes tienen forma de componentes de presentación pero leen estado implícito, lo que desdibuja esa división a propósito.
- [Diseño atómico](../diseño-atómico/): un vocabulario para las partes y para los widgets más grandes que forman.

## Referencias y lecturas adicionales

- Kent C. Dodds, «React Hooks: Compound Components», kentcdodds.com. <https://kentcdodds.com/blog/compound-components-with-react-hooks>
- Lydia Hallie y Addy Osmani, «Compound Pattern», en *Learning Patterns*, patterns.dev.
- W3C, WAI-ARIA Authoring Practices Guide, «Tabs Pattern». <https://www.w3.org/WAI/ARIA/apg/patterns/tabs/>
- Documentación de Radix UI, «Tabs». <https://www.radix-ui.com/primitives/docs/components/tabs>
- Documentación de React, «Passing Data Deeply with Context». <https://react.dev/learn/passing-data-deeply-with-context>
- Documentación de React, «cloneElement». <https://react.dev/reference/react/cloneElement>
- Documentación de React, «Children». <https://react.dev/reference/react/Children>
- Documentación de Vue, «Provide / Inject». <https://vuejs.org/guide/components/provide-inject.html>
- Documentación de Headless UI. <https://headlessui.com/>
