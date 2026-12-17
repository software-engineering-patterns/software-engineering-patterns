---
title: Componentes contenedores y de presentación
slug: componentes-contenedores-y-de-presentación
category: user-interface
kind: pattern
summary: Divide los componentes de interfaz en componentes de presentación que solo dibujan lo que reciben por props y componentes contenedores que obtienen datos, guardan estado y lo pasan hacia abajo.
aliases:
  - Componentes inteligentes y tontos
  - Componentes con estado y sin estado
  - Container-Presentational Components
  - Smart and Dumb Components
  - Stateful and Stateless Components
tags:
  - react
  - components
  - separation-of-concerns
  - front-end
related:
  - componente-de-orden-superior
  - render-props
  - proveedor
  - flux
  - vista-pasiva
  - modelo-de-presentación
  - separación-de-responsabilidades
  - diseño-atómico
---
# Componentes contenedores y de presentación

## Resumen

La división entre contenedores y presentación reparte los componentes de interfaz en dos roles. Los componentes de presentación deciden el aspecto de las cosas: reciben datos y callbacks por props y dibujan marcado, sin saber de dónde vinieron los datos. Los componentes contenedores deciden cómo funcionan las cosas: obtienen datos, se suscriben a almacenes, guardan estado y pasan los resultados a los componentes de presentación. Dan Abramov popularizó esta división para React en 2015, y después señaló que los hooks hacen innecesaria la división estricta en la mayor parte del código, aunque la idea de fondo sigue rindiendo.

## También conocido como

Componentes inteligentes y tontos (Smart and Dumb Components), componentes con estado y sin estado (Stateful and Stateless Components), componentes gordos y flacos (Fat and Skinny Components) y pantalla y componente (Screen and Component). La idea de fondo es la [separación de responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns) aplicada en la frontera de los componentes.

## Intención

Mantener la lógica de dibujo libre de acceso a datos y de efectos secundarios, para que las partes visuales de una interfaz se puedan reutilizar, previsualizar y probar de forma aislada, y la lógica de datos pueda cambiar sin tocar el marcado.

## Problema

Considera una página de historial de pedidos en el área de cuenta de un cliente. La primera versión es un solo componente. Lee el ID de la persona usuaria desde el enrutador, llama a `fetch("/api/orders?customer=...")` en un efecto, guarda `loading`, `error`, `orders` y `statusFilter` en el estado, gestiona un botón «Cancelar pedido» llamando a la API y volviendo a pedir los datos, y dibuja una tabla filtrable con insignias de estado, moneda formateada y un estado vacío.

Ese componente funciona, y después llegan tres peticiones en el mismo sprint. El equipo de soporte quiere la misma tabla de pedidos en su herramienta de administración interna, pero alimentada desde una API distinta que devuelve los pedidos de cualquier cliente. El equipo de diseño quiere cada estado de la tabla (cargando, vacía, con error, con diez pedidos, con un pedido cancelado) en la galería de componentes para poder revisarlo. Y QA quiere pruebas para el estado vacío y el formato de la moneda sin simular `fetch` ni el enrutador.

Nada de eso es fácil, porque el marcado y el acceso a datos están soldados. Para mostrar la tabla en la galería tienes que falsificar una red. Para reutilizarla en la herramienta de administración tienes que bifurcarla o añadir una prop `source` que cambie entre dos APIs dentro del componente. Cada prueba del aspecto de la tabla arrastra consigo cómo llegan los datos.

## Contexto y fuerzas

- **El mismo elemento visual aparece con distintas fuentes de datos.** Vistas para el cliente y para administración, datos vivos y simulados, reales y de previsualización.
- **Las personas diseñadoras y quienes desarrollan quieren ver cada estado visual.** Las galerías de componentes como Storybook funcionan mejor con componentes que reciben todo por props.
- **La lógica de datos cambia a su propio ritmo.** Pasar de REST a GraphQL, o añadir caché, no debería requerir editar el marcado.
- **Las pruebas de dibujo deberían ser baratas.** Dibujar un componente con props es rápido y determinista; dibujar uno que pide datos no es ninguna de las dos cosas.
- **Dividir tiene un coste.** Dos componentes y una interfaz de props donde bastaría uno, más la tentación de dividir donde no hay nada que separar.
- **Los hooks desdibujan la línea.** Un hook personalizado puede sacar la lógica de datos de un componente sin crear un segundo componente.

## Solución

Dale a cada componente uno de dos trabajos.

- **Componente de presentación.** Se ocupa del aspecto de las cosas. Recibe datos y callbacks exclusivamente por props. Guarda como mucho estado solo de interfaz (si un menú desplegable está abierto, sobre qué fila está el puntero). No importa almacenes, clientes de API, enrutadores ni contextos que lleven datos de la aplicación. Normalmente se escribe como un componente de función simple. A menudo contiene otros componentes de presentación y se reutiliza en muchos lugares.
- **Componente contenedor.** Se ocupa de cómo funcionan las cosas. Obtiene datos, se suscribe a almacenes, lee los parámetros de la ruta, guarda el estado de la aplicación y define los callbacks que realizan efectos secundarios. Dibuja poco o nada de marcado propio, típicamente solo un componente de presentación con las props rellenas.

El contrato entre ellos es la interfaz de props del componente de presentación. Esa interfaz es una API pequeña y tipada que dice exactamente lo que necesita la vista. Cualquier cosa que la satisfaga, sea un contenedor, una prueba o una historia de la galería, puede alimentar la vista.

Esta es la forma de la era de React de una idea antigua. La [Vista pasiva](../vista-pasiva/) de Martin Fowler también le quita la lógica a la vista y la deja para que se controle desde fuera. La diferencia es que el contenedor es él mismo un componente en el mismo árbol, no un objeto presentador aparte, y el componente de presentación recibe datos en lugar de que lo piquen con llamadas a setters.

## Estructura

```mermaid
flowchart TD
    Router[Route params] --> C[OrderHistoryContainer]
    API[(Orders API)] <--> C
    C -- "orders, status, onCancel" --> P[OrderTable]
    P --> Row[OrderRow]
    P --> Badge[StatusBadge]
    Story[Gallery story or test] -- "fixed props" --> P
    Admin[AdminOrdersContainer] -- "orders, status, onCancel" --> P
```

El contenedor es dueño de la conversación con el mundo exterior: entran los parámetros de la ruta, salen las llamadas a la API. Convierte los resultados en props y dibuja el `OrderTable` de presentación, que se compone de piezas de presentación más pequeñas. Una historia de la galería, una prueba u otro contenedor (el de la herramienta de administración) pueden dibujar la misma tabla proporcionando las mismas props.

## Ejemplo

Primero, el lado de presentación. Sabe qué aspecto tienen los pedidos y nada sobre de dónde vienen.

```tsx
export interface OrderSummary {
  id: string;
  placedAt: string; // ISO 8601
  totalCents: number;
  currency: string;
  status: "pending" | "shipped" | "delivered" | "canceled";
}

export type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; orders: OrderSummary[] };

export interface OrderTableProps {
  state: LoadState;
  statusFilter: OrderSummary["status"] | "all";
  onStatusFilterChange: (status: OrderTableProps["statusFilter"]) => void;
  onCancel?: (orderId: string) => void; // omitted where canceling is not allowed
  cancelingId?: string;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export function OrderTable({ state, statusFilter, onStatusFilterChange, onCancel, cancelingId }: OrderTableProps) {
  if (state.kind === "loading") return <p role="status">Loading orders...</p>;
  if (state.kind === "error") return <p role="alert">Could not load orders: {state.message}</p>;

  const visible = statusFilter === "all" ? state.orders : state.orders.filter((o) => o.status === statusFilter);

  return (
    <section>
      <label>
        Status{" "}
        <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value as OrderTableProps["statusFilter"])}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="canceled">Canceled</option>
        </select>
      </label>
      {visible.length === 0 ? (
        <p>No orders match this filter.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Total</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{new Date(order.placedAt).toLocaleDateString("en-US")}</td>
                <td>{money(order.totalCents, order.currency)}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>
                  {onCancel && order.status === "pending" && (
                    <button disabled={cancelingId === order.id} onClick={() => onCancel(order.id)}>
                      {cancelingId === order.id ? "Canceling..." : "Cancel"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: OrderSummary["status"] }) {
  return <span className={`badge badge--${status}`}>{status}</span>;
}
```

Ahora el contenedor para la página de la cuenta del cliente. Lee la ruta, habla con la API y es dueño del estado. No dibuja nada más que la tabla.

```tsx
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { OrderTable, type LoadState, type OrderTableProps, type OrderSummary } from "./OrderTable";

export function OrderHistoryContainer() {
  const { customerId } = useParams<{ customerId: string }>();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [statusFilter, setStatusFilter] = useState<OrderTableProps["statusFilter"]>("all");
  const [cancelingId, setCancelingId] = useState<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/customers/${customerId}/orders`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState({ kind: "ready", orders: (await res.json()) as OrderSummary[] });
    } catch (err) {
      if (!signal?.aborted) setState({ kind: "error", message: (err as Error).message });
    }
  }, [customerId]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cancel = async (orderId: string) => {
    setCancelingId(orderId);
    try {
      await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      await load();
    } finally {
      setCancelingId(undefined);
    }
  };

  return (
    <OrderTable
      state={state}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      onCancel={cancel}
      cancelingId={cancelingId}
    />
  );
}
```

La recompensa aparece en los otros dos consumidores. Una historia de la galería o una prueba dibuja la tabla con props fijas y sin red:

```tsx
import { render, screen } from "@testing-library/react";
import { OrderTable } from "./OrderTable";

test("shows an empty message when the filter matches nothing", () => {
  render(
    <OrderTable
      state={{ kind: "ready", orders: [{ id: "A-1001", placedAt: "2026-03-02T10:00:00Z", totalCents: 4_250, currency: "USD", status: "delivered" }] }}
      statusFilter="pending"
      onStatusFilterChange={() => {}}
    />,
  );
  expect(screen.getByText("No orders match this filter.")).toBeTruthy();
});
```

Y la herramienta de administración escribe su propio contenedor pequeño contra una API distinta, omite `onCancel` porque los agentes de soporte cancelan mediante otro flujo de trabajo, y reutiliza `OrderTable` sin cambios.

Con hooks, a menudo puedes saltarte el componente contenedor y mover su lógica a un hook personalizado como `useCustomerOrders(customerId)` que devuelva `{ state, cancel, cancelingId }`. El componente de la página entonces llama al hook y dibuja `OrderTable`. La separación sobrevive; solo desaparece el componente extra.

## Cuándo usarlo

- Un componente visual debe dibujar datos de más de una fuente, como las vistas para el cliente y para administración de la misma tabla.
- Mantienes una galería de componentes o un sistema de diseño y necesitas que cada estado visual se pueda reproducir a partir de props.
- Las pruebas de dibujo deberían ejecutarse sin simulaciones de red, enrutadores ni almacenes.
- Personas distintas son dueñas de la apariencia y de la lógica de datos, y quieres una interfaz de props tipada como punto de entrega.
- La capa de datos probablemente va a cambiar (una API nueva, una caché nueva, una biblioteca de almacenes nueva) mientras lo visual se queda igual.

## Cuándo no usarlo

- Como regla general para todos los componentes. Un panel de configuración único con una sola fuente de datos gana poco al dividirse en dos.
- Cuando un hook personalizado puede llevar la lógica de datos. Un hook te da la misma separación sin el componente extra.
- Para consumidores profundamente anidados que necesitan todos los mismos datos. Pasar props a través de muchas capas de presentación crea prop drilling; un [Proveedor](../proveedor/) en la parte de arriba a menudo encaja mejor.
- Cuando el «contenedor» solo contendría un paso directo de una prop. Eso es una capa vacía, no una separación.
- En frameworks de componentes de servidor donde el componente de servidor ya obtiene los datos y el componente de cliente ya dibuja. El framework trazó la línea por ti.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los componentes de presentación se pueden reutilizar con distintas fuentes de datos | Más archivos y una interfaz de props por cada división |
| Cada estado visual se puede reproducir a partir de props en galerías y pruebas | Fomenta dividir prematuramente componentes que nunca varían |
| La lógica de datos puede cambiar sin tocar el marcado | Los contenedores pueden convertirse en pasos directos delgados que añaden indirección |
| Las interfaces de props documentan exactamente lo que necesita una vista | Los árboles profundos de componentes de presentación llevan al prop drilling |
| Propiedad clara entre las responsabilidades visuales y las de datos | Los hooks ofrecen el mismo beneficio con menos estructura, lo que hace que la división se sienta anticuada |

La tensión central está entre la separación y la ceremonia. Un componente de presentación con una interfaz de props limpia es una de las cosas más reutilizables que puedes construir en una base de código de interfaz. Pero cada división añade un archivo y una interfaz, y la mayoría de los componentes solo tienen una fuente de datos en toda su vida. El propio Abramov escribió en 2019 que ya no sugiere dividir los componentes de esta forma por omisión, porque los hooks permiten extraer la lógica sin el componente extra. La regla útil es la que está debajo del patrón: mantén el código de dibujo libre de acceso a datos donde la reutilización o las pruebas se beneficien, y usa el mecanismo más ligero (contenedor, hook o [Componente de orden superior](../componente-de-orden-superior/)).

## Notas de implementación

- **Traza la línea en la interfaz de props.** Si un componente importa un cliente de API, un almacén o un hook del enrutador, no es de presentación, diga lo que diga su nombre.
- **El estado solo de interfaz está bien en los componentes de presentación.** Un estado de hover o un menú abierto no hacen «inteligente» a un componente. Los datos de la aplicación sí.
- **Modela la carga y los errores como datos.** Una unión discriminada como `LoadState` permite que el componente de presentación dibuje cada estado, y que las historias cubran cada uno.
- **Haz que las capacidades opcionales sean props opcionales.** Omitir `onCancel` esconde el botón de cancelar; eso es más limpio que un indicador `canCancel` aparte.
- **Genera los contenedores cuando el patrón es mecánico.** El `connect` de React Redux es un [Componente de orden superior](../componente-de-orden-superior/) que construye un contenedor a partir de dos funciones de mapeo.
- **No nombres las carpetas por rol.** Agrupar los archivos en directorios `containers/` y `components/` dispersa una funcionalidad por todo el árbol. Mantén cada contenedor junto a la vista que alimenta.

## Usos conocidos

- El artículo de Dan Abramov de 2015 le puso nombre al patrón para React, y le dio forma a las primeras guías de Redux.
- La función `connect` de React Redux genera componentes contenedores que mapean el estado del almacén y el dispatch a las props de un componente de presentación.
- Las galerías de componentes como Storybook dependen de componentes que se dibujan por completo a partir de props.
- El App Router de Next.js y otros frameworks de React Server Components dividen el trabajo a lo largo de una línea parecida, con componentes de servidor que obtienen datos y componentes de cliente que gestionan la interacción.

## Patrones relacionados

- [Componente de orden superior](../componente-de-orden-superior/): una función que genera contenedores, como lo hace el `connect` de React Redux.
- [Render props](../render-props/): otra forma de darle los datos de un contenedor a un marcado arbitrario, donde quien llama elige la vista.
- [Proveedor](../proveedor/): proporciona datos compartidos en lo profundo del árbol, reduciendo las props que los contenedores deben pasar hacia abajo.
- [Flux](../flux/): la arquitectura de almacenes a la que se suscribían los primeros contenedores.
- [Vista pasiva](../vista-pasiva/): el patrón de la era del escritorio de una vista sin lógica controlada desde fuera.
- [Modelo de presentación](../modelo-de-presentación/): saca el estado y el comportamiento de la vista a un objeto de modelo aparte; los contenedores cumplen un rol parecido dentro del árbol de componentes.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que aplica este patrón.
- [Diseño atómico](../diseño-atómico/): un vocabulario para organizar los propios componentes de presentación.

## Referencias y lecturas adicionales

- Dan Abramov, «Presentational and Container Components», Medium, 2015, con una nota de actualización de 2019. <https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0>
- Lydia Hallie y Addy Osmani, «Container/Presentational Pattern», en *Learning Patterns*, patterns.dev.
- Documentación de React, «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- Documentación de React Redux, «connect()». <https://react-redux.js.org/api/connect>
- Documentación de React Redux, «Hooks». <https://react-redux.js.org/api/hooks>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Wikipedia, «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
