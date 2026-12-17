---
title: Render props
slug: render-props
category: user-interface
kind: pattern
summary: Un componente comparte su estado y su comportamiento llamando a una prop de función que devuelve el marcado que hay que dibujar, para que quien lo llama decida el aspecto de la salida.
aliases:
  - Prop de render
  - Función como hijo
  - Hijos como función
  - Render Props
  - Render Prop
  - Function as Child
  - Children as a Function
tags:
  - react
  - components
  - composition
  - inversion-of-control
related:
  - componente-de-orden-superior
  - componentes-compuestos
  - componentes-contenedores-y-de-presentación
  - función-de-orden-superior
  - inversión-de-control
  - método-plantilla
  - estrategia
  - clausura
---
# Render props

## Resumen

Una render prop es una prop cuyo valor es una función que devuelve interfaz. Un componente que es dueño de algún estado o comportamiento (un temporizador, la posición del ratón, una petición de datos, una selección) llama a esa función con su estado actual y dibuja lo que sea que devuelva. El componente aporta la lógica; quien lo llama aporta el marcado. Michael Jackson popularizó la técnica en 2017, la documentación de React después le dio una página propia, y se convirtió en la principal alternativa a los componentes de orden superior hasta que los hooks se quedaron con la mayoría de sus usos.

## También conocido como

Prop de render (Render Prop), función como hijo (Function as Child), hijos como función (Children as a Function). Los dos últimos nombres describen la variante común en la que la función se pasa como `children` en lugar de como una prop llamada `render`.

## Intención

Compartir lógica con estado entre componentes entregándole a quien llama un punto de enganche en forma de función dentro del dibujado, para que la lógica se reutilice mientras quien llama conserva el control total de la salida.

## Problema

Considera el flujo de compra de un sitio de venta de entradas. Cuando un cliente elige asientos para un concierto, los asientos se reservan durante diez minutos. La reserva aparece en tres lugares, y cada uno tiene un aspecto distinto. El encabezado del sitio muestra una pequeña píldora: «Asientos reservados 8:42». La página de checkout muestra una barra de progreso que se pone roja cuando queda menos de un minuto, más un botón «¿Necesitas más tiempo?» que amplía la reserva una vez. Y el mapa de asientos no muestra nada hasta que la reserva caduca, momento en el que superpone «Tu reserva ha caducado. Vuelve a elegir tus asientos.»

Los tres necesitan la misma lógica: calcular el tiempo restante a partir de un vencimiento que da el servidor, avanzar cada segundo, dejar de avanzar cuando el componente se desmonta, llamar al endpoint de extensión y tomar el vencimiento nuevo, y anunciar el vencimiento exactamente una vez. Escribir eso tres veces invita a tres bugs ligeramente distintos: uno filtra un intervalo, otro se desfasa porque cuenta ticks en lugar de comparar con el reloj, y otro dispara dos veces el callback de vencimiento.

Podrías construir un componente `HoldTimer` con props para cada variante visual (`variant="pill" | "bar" | "overlay"`), pero cada nueva ubicación implicaría otra variante y otra rama dentro del componente compartido. Podrías escribir un [Componente de orden superior](../componente-de-orden-superior/) `withHoldTimer`, pero entonces los valores del temporizador llegarían como props inyectadas desde fuera, el padre no podría pasar con facilidad un ID de reserva por instancia, y los nombres `remainingMs` y `extend` podrían chocar con props que el componente ya tiene. Lo que quieres es compartir la lógica del avance y dejarle cada píxel a quien llama.

## Contexto y fuerzas

- **La lógica se repite, el marcado no.** La misma máquina de estados necesita visuales muy distintos en distintos lugares.
- **Al componente compartido no le debería crecer una variante por cada uso.** Cada nueva opción de layout dentro de él es una rama que mantienes para siempre.
- **Quienes llaman necesitan los valores, no un widget terminado.** Quieren `remainingMs` y `extend` para construir su propia interfaz.
- **La configuración difiere por instancia.** Cada reserva tiene su propio ID y su propio vencimiento, que deberían ser props ordinarias, no configuración de un HOC.
- **El flujo de datos explícito es valioso.** Quieres ver, en el punto de llamada, de dónde viene `remainingMs`.
- **El anidamiento tiene un coste.** Varios componentes con render props usados juntos producen JSX con mucha sangría, una «pirámide de callbacks».

## Solución

Construye un componente que sea dueño de la lógica y que no dibuje nada propio. En su lugar, acepta una prop de función y la llama con su estado.

Los participantes son:

- **Componente con render prop (el proveedor de la lógica)**: guarda el estado, ejecuta los efectos y expone un objeto pequeño y tipado de valores y acciones. Su método de render devuelve `props.children(state)` o `props.render(state)`.
- **Función de render (el marcado de quien llama)**: una función que va de ese objeto de estado a la interfaz. Normalmente se escribe en línea en el punto de llamada, como una [clausura](https://en.wikipedia.org/wiki/Closure_(computer_programming)) sobre las props y el estado de quien llama.
- **Objeto de estado**: el contrato entre ambos. Mantenlo pequeño y estable: los valores que quien llama necesita para dibujar, más las funciones que puede llamar.

Esto es [inversión de control](https://en.wikipedia.org/wiki/Inversion_of_control) en el paso de dibujado. El componente compartido llama de vuelta al código de quien lo usa en exactamente un punto, «ahora dibuja esto», de forma muy parecida a como un [Método plantilla](../método-plantilla/) delega un paso a una subclase, excepto que el paso delegado es una función que se pasa en tiempo de ejecución, lo que lo acerca más a [Estrategia](../estrategia/).

## Estructura

```mermaid
sequenceDiagram
    participant Parent as CheckoutPage
    participant Timer as HoldTimer
    participant Fn as Render function
    Parent->>Timer: render with holdId, expiresAt, children
    loop every second
        Timer->>Timer: recompute remainingMs
        Timer->>Fn: children({ remainingMs, expired, extend })
        Fn-->>Timer: progress bar markup
    end
    Fn->>Timer: extend() on button click
    Timer->>Timer: update expiresAt from server
```

El padre dibuja `HoldTimer` con props ordinarias y una función en línea como hijos. Cada segundo, el temporizador recalcula su estado y llama a la función, que devuelve el marcado que quiera el padre. Cuando la persona usuaria hace clic en «¿Necesitas más tiempo?», el marcado del padre llama a `extend`, que proporcionó el temporizador; el temporizador habla con el servidor y actualiza su propio estado, y la siguiente llamada a la función refleja el vencimiento nuevo.

## Ejemplo

El componente con render prop es dueño de toda la lógica de tiempo.

```tsx
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface HoldState {
  remainingMs: number;
  expired: boolean;
  canExtend: boolean;
  extending: boolean;
  extend: () => Promise<void>;
}

interface HoldTimerProps {
  holdId: string;
  expiresAt: Date;
  onExpire?: () => void;
  children: (hold: HoldState) => ReactNode;
}

export function HoldTimer({ holdId, expiresAt: initialExpiry, onExpire, children }: HoldTimerProps) {
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [now, setNow] = useState(() => Date.now());
  const [extended, setExtended] = useState(false);
  const [extending, setExtending] = useState(false);
  const expiredNotified = useRef(false);

  const remainingMs = Math.max(0, expiresAt.getTime() - now);
  const expired = remainingMs === 0;

  useEffect(() => {
    if (expired) return;
    const id = setInterval(() => setNow(Date.now()), 1_000); // compare with the clock, never count ticks
    return () => clearInterval(id);
  }, [expired]);

  useEffect(() => {
    if (expired && !expiredNotified.current) {
      expiredNotified.current = true;
      onExpire?.();
    }
  }, [expired, onExpire]);

  const extend = async () => {
    if (extended || expired) return;
    setExtending(true);
    try {
      const res = await fetch(`/api/holds/${holdId}/extend`, { method: "POST" });
      if (!res.ok) throw new Error(`Extend failed: HTTP ${res.status}`);
      const body = (await res.json()) as { expiresAt: string };
      setExpiresAt(new Date(body.expiresAt));
      setExtended(true);
    } finally {
      setExtending(false);
    }
  };

  return <>{children({ remainingMs, expired, canExtend: !extended && !expired, extending, extend })}</>;
}

export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1_000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
```

Tres llamadores, tres apariencias, una implementación. La píldora del encabezado:

```tsx
export function HeaderHoldPill({ hold }: { hold: { id: string; expiresAt: Date } }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ remainingMs, expired }) =>
        expired ? null : <span className="pill">Seats held {formatClock(remainingMs)}</span>
      }
    </HoldTimer>
  );
}
```

La página de checkout, con una barra de progreso y el botón de extensión:

```tsx
const HOLD_MS = 10 * 60 * 1_000;

export function CheckoutHoldBanner({ hold, onExpire }: { hold: { id: string; expiresAt: Date }; onExpire: () => void }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt} onExpire={onExpire}>
      {({ remainingMs, expired, canExtend, extending, extend }) => (
        <div className={remainingMs < 60_000 ? "hold hold--urgent" : "hold"}>
          <progress max={HOLD_MS} value={remainingMs} aria-label="Time left to complete checkout" />
          <span>{expired ? "Hold expired" : `${formatClock(remainingMs)} left`}</span>
          {canExtend && (
            <button onClick={() => void extend()} disabled={extending}>
              {extending ? "Extending..." : "Need more time?"}
            </button>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

Y la superposición del mapa de asientos, a la que solo le importa el vencimiento y que se cierra sobre su propia prop `onReset`:

```tsx
export function SeatMapHoldGuard({ hold, onReset, children }: {
  hold: { id: string; expiresAt: Date };
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ expired }) => (
        <div className="seat-map">
          {children}
          {expired && (
            <div role="alertdialog" className="overlay">
              <p>Your hold expired. Choose seats again.</p>
              <button onClick={onReset}>Start over</button>
            </div>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

La versión con un hook personalizado de la misma lógica, `useHold(holdId, expiresAt)` que devuelve `HoldState`, permitiría que cada llamador escribiera `const hold = useHold(...)` y se saltara el anidamiento. En código nuevo, esa suele ser la mejor opción. La forma con render prop sigue siendo útil cuando la lógica necesita vivir en el árbol, por ejemplo para dibujar un límite, acotar un contexto o usarse desde código que no puede llamar hooks.

## Cuándo usarlo

- Varios lugares necesitan la misma lógica con estado con un marcado completamente distinto.
- Quien llama debería ver, en el punto de llamada, qué valores usa y de dónde vienen.
- La lógica compartida debe estar en el árbol de componentes, por ejemplo para proporcionar contexto a la salida dibujada, medir un nodo del DOM o dibujar un portal.
- Estás escribiendo una biblioteca que debe admitir componentes de clase o llamadores que no pueden usar hooks.
- Quieres configuración por instancia mediante props ordinarias en lugar de argumentos de una fábrica de HOC.

## Cuándo no usarlo

- En componentes de función donde un hook personalizado puede devolver el mismo estado. Un hook evita un componente extra y el JSX anidado.
- Cuando anidarías tres o más componentes con render props. La pirámide de sangría daña la legibilidad; combínalos en un hook o en un solo componente compuesto.
- Cuando quien llama siempre dibuja lo mismo. Entonces un componente normal con props es más simple.
- Para un conjunto relacionado de subcomponentes que comparten estado implícito, como pestañas o menús. Los [Componentes compuestos](../componentes-compuestos/) lo expresan de forma más natural.
- En caminos calientes donde la función en línea anula la memoización de un hijo puro y los renders extra son medibles.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quien llama controla cada píxel de la salida | Las render props anidadas producen JSX profundo y difícil de leer |
| El flujo de datos es explícito en el punto de llamada, sin props inyectadas escondidas | Las funciones en línea son nuevas en cada render, lo que anula `React.memo` en los hijos |
| No hay choques de nombres de props, a diferencia de los HOC apilados | El componente compartido no se puede usar con facilidad fuera del dibujado, por ejemplo en un gestor de eventos |
| Configuración por instancia mediante props normales | Los hooks ahora cubren la mayor parte del mismo terreno con menos ceremonia |
| Funciona con componentes de clase y dentro del árbol (límites, portales, contexto) | La forma del objeto de estado es una API que debes mantener estable |

La tensión central está entre la flexibilidad y la legibilidad. Las render props le dan a quien llama el control completo y hacen visible el flujo de datos, lo cual es una mejora real frente a los [Componentes de orden superior](../componente-de-orden-superior/). Pero cada render prop añade un nivel de sangría y una clausura, y combinar varias se convierte rápidamente en una pirámide. Los hooks resolvieron la mayor parte de esto para los componentes de función al permitirte llamar directamente a la lógica. Reserva las render props para los casos en que la pieza compartida de verdad necesita ser un componente en el árbol.

## Notas de implementación

- **Elige una convención.** Usa `children` como función o una prop llamada `render`, y mantenla en toda la base de código. `children` se lee mejor en JSX; una prop con nombre permite varios espacios de render, como `renderItem` y `renderEmpty`.
- **Tipa estrictamente la función de render.** `children: (state: HoldState) => ReactNode` les da a quienes llaman autocompletado completo y evita que pasen elementos simples por error.
- **Mantén pequeño el objeto de estado.** Expón valores y acciones, no setters del estado interno. Cuanto más pequeño es el contrato, más libertad tienes para cambiar la implementación.
- **Ten cuidado con `PureComponent` y `React.memo`.** Una render prop definida en línea es una función nueva en cada render, así que un componente con render prop memoizado vuelve a dibujarse de todas formas. Define la función una sola vez si eso importa.
- **Usa el reloj, no el recuento de ticks.** Cualquier componente temporizador debería recalcular a partir de `Date.now()`, porque los intervalos se desfasan y se pausan en las pestañas en segundo plano.
- **Prueba a través de la función de render.** Dibuja el componente con una función que capture el estado que recibe, y después afirma sobre ese estado conforme avanza el tiempo con temporizadores falsos.

## Usos conocidos

- La API de Context de React, tal como se presentó en React 16.3, exponía `<Context.Consumer>`, que recibe una función como hijo.
- Las versiones 4 y 5 de React Router admitían props de función `render` y `children` en `<Route>`.
- El componente `<Formik>` de Formik acepta una función como hijos que recibe el estado del formulario y sus gestores.
- Downshift, una biblioteca accesible de autocompletado, se construyó alrededor de una render prop antes de añadir hooks.
- React Motion y react-virtualized usaban render props para que quienes los llamaban dibujaran elementos animados o virtualizados.

## Patrones relacionados

- [Componente de orden superior](../componente-de-orden-superior/): la otra técnica de reutilización anterior a los hooks; inyecta props desde fuera, mientras que las render props dejan que quien llama las tome.
- [Componentes compuestos](../componentes-compuestos/): comparten estado implícito entre varios hijos que cooperan en lugar de pasar el estado a una sola función.
- [Componentes contenedores y de presentación](../componentes-contenedores-y-de-presentación/): un componente con render prop es un contenedor cuya parte de presentación se elige en cada punto de llamada.
- [Función de orden superior](../función-de-orden-superior/): un componente con render prop es un componente que recibe una función.
- [Inversión de control](../inversión-de-control/): el componente compartido llama al código de quien lo usa, no al revés.
- [Método plantilla](../método-plantilla/) y [Estrategia](../estrategia/): los ancestros basados en clases de «delegarle un paso a otra persona».
- [Clausura](../clausura/): la función de render se cierra sobre las props de quien llama, que es lo que hace tan cómodo el uso en línea.

## Referencias y lecturas adicionales

- Documentación de React (heredada), «Render Props». <https://legacy.reactjs.org/docs/render-props.html>
- Michael Jackson, «Use a Render Prop!», blog de React Training, 2017.
- Documentación de React, «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- Documentación de React (heredada), «Introducing Hooks». <https://legacy.reactjs.org/docs/hooks-intro.html>
- Kent C. Dodds, «Inversion of Control», kentcdodds.com. <https://kentcdodds.com/blog/inversion-of-control>
- Lydia Hallie y Addy Osmani, «Render Props Pattern», en *Learning Patterns*, patterns.dev.
- Documentación de Formik, «<Formik />». <https://formik.org/docs/api/formik>
- Repositorio de Downshift en GitHub. <https://github.com/downshift-js/downshift>
- Wikipedia, «Inversion of control». <https://en.wikipedia.org/wiki/Inversion_of_control>
