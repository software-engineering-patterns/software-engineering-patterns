---
title: Componente de orden superior
slug: componente-de-orden-superior
category: user-interface
kind: pattern
summary: Una función que recibe un componente y devuelve un componente nuevo que lo envuelve, añadiendo datos, comportamiento o verificaciones sin cambiar el original.
aliases:
  - HOC
  - Potenciador de componentes
  - Higher-Order Component
  - Component Enhancer
tags:
  - react
  - components
  - composition
  - code-reuse
related:
  - función-de-orden-superior
  - decorador
  - render-props
  - componentes-contenedores-y-de-presentación
  - proveedor
  - mixin
  - composición-de-funciones
---
# Componente de orden superior

## Resumen

Un componente de orden superior (HOC, por higher-order component) es una función que recibe un componente y devuelve un componente nuevo. El componente devuelto dibuja el original, normalmente con props extra inyectadas, y puede añadir comportamiento a su alrededor: leer datos compartidos, verificar permisos, registrar analítica o capturar errores. La idea es la [función de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) aplicada a los componentes de interfaz. Los HOC fueron la forma principal de compartir lógica entre los componentes de clase de React desde 2015 hasta que llegaron los hooks en 2019, y todavía te los encuentras en bibliotecas y en bases de código antiguas.

## También conocido como

HOC, potenciador de componentes (Component Enhancer), componente envoltorio (Wrapper Component). Algunas bibliotecas llaman «potenciador» (enhancer) o «conector» (connector) a una fábrica de HOC configurada.

## Intención

Reutilizar lógica transversal de los componentes envolviéndolos en una función, para que la lógica viva en un solo lugar y los componentes envueltos no sepan cómo se obtuvieron sus props extra.

## Problema

Considera la herramienta interna de soporte de una tienda en línea. Los agentes de soporte ven una docena de paneles: búsqueda de pedidos, emisión de reembolsos, corrección de direcciones, notas de la cuenta, alertas de fraude. Cada panel necesita las mismas tres cosas. Necesita al agente con sesión iniciada. Debe esconderse, o mostrar un mensaje de «no tienes acceso», a menos que el agente tenga un permiso específico como `refunds:issue`. Y debe enviar un evento de analítica de «panel visto» cuando se monta, etiquetado con el nombre del panel.

En la primera versión, cada panel hace esto por su cuenta. Cada uno lee la sesión, verifica el permiso con código ligeramente distinto y dispara el evento de analítica en su propio efecto. Después seguridad pide que se registren las negaciones de permiso. Producto pide el nombre del panel en cada evento de analítica siguiendo un nuevo esquema de nombres. Doce paneles necesitan la misma edición, y dos la hacen mal.

En la era de los componentes de clase no había una forma limpia de compartir esto. Los mixins de `createClass` de los primeros tiempos de React permitían que varias fuentes escribieran en el estado y en los métodos del ciclo de vida del mismo componente, lo que causaba choques de nombres y dependencias escondidas; el equipo de React terminó publicando «Mixins Considered Harmful» para alejar a la gente de ellos. Heredar de una clase base de panel compartida ataba todos los paneles a una sola jerarquía. Lo que quieres es una forma de decir «este panel requiere `refunds:issue`» una sola vez, de forma declarativa, y que la verificación, el registro y la conexión con la sesión ocurran a su alrededor.

## Contexto y fuerzas

- **La misma responsabilidad aparece en muchos componentes.** La autenticación, los permisos, la analítica, los feature flags y las suscripciones a datos atraviesan las funcionalidades.
- **Los componentes deberían mantenerse centrados.** Un formulario de reembolso debería tratar de reembolsos, no de la fontanería de la sesión.
- **La composición le gana a la herencia.** React deliberadamente no tiene una propuesta de herencia de componentes, y los [mixins](https://en.wikipedia.org/wiki/Mixin) resultaron frágiles.
- **La seguridad de tipos importa.** Las props inyectadas deben desaparecer del tipo de props del componente exterior, o a quienes lo llaman se les pedirán props que no pueden proporcionar.
- **Los envoltorios son invisibles en el punto de llamada.** Lo que sea que haga el HOC queda escondido del código que dibuja el componente, lo que ayuda y también estorba.
- **Ahora existen los hooks.** En los componentes de función, un hook personalizado normalmente resuelve el mismo problema con menos indirección.

## Solución

Escribe una función que reciba un componente y devuelva uno nuevo.

```text
enhance: (Wrapped: Component<P>) => Component<P minus injected props>
```

Los participantes son:

- **Componente envuelto**: el componente original. Declara las props que necesita, incluidas las que el HOC va a inyectar, y no sabe nada del HOC.
- **Componente de orden superior**: la función. Define y devuelve un componente interno que obtiene los datos extra (de un contexto, de un almacén o de una suscripción), decide si dibujar y cómo, y dibuja el componente envuelto con sus propias props más las inyectadas.
- **Componente potenciado**: el componente devuelto. Quienes lo llaman lo dibujan como cualquier otro, pasando solo las props que el HOC no proporciona.
- **Fábrica de HOC** (opcional): una función que recibe configuración y devuelve un HOC, como `withPermission("refunds:issue")`. Esto permite configurar los HOC y después componerlos.

Las reglas que mantienen cuerdos a los HOC vienen directamente de la documentación de React: no mutes el componente envuelto, deja pasar las props no relacionadas, fija un nombre para mostrar (display name) para depurar, y aplica los HOC fuera del render para que la identidad del componente se mantenga estable.

Un HOC es la forma de interfaz del patrón [Decorador](../decorador/): conserva la interfaz (un componente), envuelve una instancia de ella y añade comportamiento antes o después de delegar.

## Estructura

```mermaid
flowchart LR
    Caller["Caller renders SecureRefundPanel with orderId"] --> U[withCurrentAgent]
    U --> A[withPermission]
    A --> T[withPanelTracking]
    T --> W[RefundPanel]
    Ctx[(Session context)] -.-> U
    Analytics[(Analytics client)] -.-> T
```

Cada HOC añade una capa alrededor del componente. Quien llama dibuja el componente potenciado más exterior y pasa solo `orderId`. `withCurrentAgent` lee la sesión e inyecta `agent`. `withPermission` verifica los permisos del agente y, cuando hace falta, dibuja una negación en lugar del panel. `withPanelTracking` dispara el evento de analítica y, como está dentro de la verificación de permisos, solo cuenta las vistas que se permitieron. El `RefundPanel` más interior recibe `orderId` y `agent` y dibuja el formulario.

## Ejemplo

Se supone que las piezas de la sesión y de la analítica existen en otro lugar de la aplicación.

```tsx
import { createContext, useContext, useEffect, type ComponentType } from "react";

export interface Agent {
  id: string;
  name: string;
  permissions: ReadonlySet<string>;
}

export const SessionContext = createContext<Agent | null>(null);
declare const analytics: { track(event: string, properties: Record<string, string>): void };
declare const auditLog: { permissionDenied(agentId: string, permission: string): void };

const nameOf = (c: { displayName?: string; name: string }) => c.displayName || c.name || "Component";
```

El primer HOC inyecta al agente con sesión iniciada. Su tipo de salida quita `agent` de las props, así que a quienes lo llaman nunca se les pide.

```tsx
export interface WithAgentProps {
  agent: Agent;
}

export function withCurrentAgent<P extends WithAgentProps>(Wrapped: ComponentType<P>) {
  function WithCurrentAgent(props: Omit<P, keyof WithAgentProps>) {
    const agent = useContext(SessionContext);
    if (!agent) return <p role="alert">Your session has expired. Please sign in again.</p>;
    // TypeScript cannot prove Omit<P, "agent"> & { agent } is P for a generic P, so assert it.
    const full = { ...props, agent } as unknown as P;
    return <Wrapped {...full} />;
  }
  WithCurrentAgent.displayName = `withCurrentAgent(${nameOf(Wrapped)})`;
  return WithCurrentAgent;
}
```

El segundo es una fábrica: configúrala con un permiso y obtienes de vuelta un HOC. Necesita `agent` de la capa que está fuera de él, así que conserva `agent` en sus propias props.

```tsx
export function withPermission(permission: string) {
  return function <P extends WithAgentProps>(Wrapped: ComponentType<P>) {
    function WithPermission(props: P) {
      const allowed = props.agent.permissions.has(permission);
      useEffect(() => {
        if (!allowed) auditLog.permissionDenied(props.agent.id, permission);
      }, [allowed, props.agent.id]);

      if (!allowed) return <p>You need the "{permission}" permission to use this panel.</p>;
      return <Wrapped {...props} />;
    }
    WithPermission.displayName = `withPermission(${permission})(${nameOf(Wrapped)})`;
    return WithPermission;
  };
}

export function withPanelTracking(panelName: string) {
  return function <P extends object>(Wrapped: ComponentType<P>) {
    function WithPanelTracking(props: P) {
      useEffect(() => {
        analytics.track("support_panel_viewed", { panel: panelName });
      }, []);
      return <Wrapped {...props} />;
    }
    WithPanelTracking.displayName = `withPanelTracking(${nameOf(Wrapped)})`;
    return WithPanelTracking;
  };
}
```

El componente envuelto es ordinario. Declara lo que necesita y hace su único trabajo.

```tsx
interface RefundPanelProps extends WithAgentProps {
  orderId: string;
}

function RefundPanel({ orderId, agent }: RefundPanelProps) {
  const issueRefund = async (form: FormData) => {
    await fetch(`/api/orders/${orderId}/refunds`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountCents: Math.round(Number(form.get("amount")) * 100),
        reason: form.get("reason"),
        issuedBy: agent.id,
      }),
    });
  };

  return (
    <form action={issueRefund}>
      <h2>Refund order {orderId}</h2>
      <label>Amount (USD) <input name="amount" type="number" step="0.01" min="0.01" required /></label>
      <label>Reason <textarea name="reason" required /></label>
      <button type="submit">Issue refund as {agent.name}</button>
    </form>
  );
}

// Compose once, at module level, never inside render.
export const SecureRefundPanel = withCurrentAgent(
  withPermission("refunds:issue")(withPanelTracking("refunds")(RefundPanel)),
);

// Usage: the caller supplies only what the HOCs do not.
export function OrderPage({ orderId }: { orderId: string }) {
  return <SecureRefundPanel orderId={orderId} />;
}
```

Ahora cada uno de los demás paneles recibe el mismo tratamiento en una línea, y un cambio en el registro de permisos ocurre exactamente en una función.

Para comparar, el mismo comportamiento en una base de código que prioriza los hooks tiene este aspecto. Es más corto y más fácil de tipar, y por eso el código nuevo normalmente lo prefiere.

```tsx
function useRequiredPermission(permission: string, panelName: string) {
  const agent = useContext(SessionContext);
  const allowed = agent?.permissions.has(permission) ?? false;
  useEffect(() => analytics.track("support_panel_viewed", { panel: panelName }), [panelName]);
  useEffect(() => {
    if (agent && !allowed) auditLog.permissionDenied(agent.id, permission);
  }, [agent, allowed, permission]);
  return { agent, allowed };
}
```

Lo que el hook no puede hacer es decidir, desde fuera, que el componente no debe dibujarse en absoluto. El componente tiene que llamar al hook y ramificar él mismo según `allowed`. Esa capacidad de envolver el dibujado, en lugar de alimentarlo con datos, es donde los HOC todavía se ganan el sueldo.

## Cuándo usarlo

- Necesitas envolver el dibujado en sí: proteger un componente detrás de un permiso o un feature flag, añadir un límite de errores (error boundary) o poner una alternativa de respaldo en su lugar.
- Estás trabajando con componentes de clase, que no pueden llamar hooks.
- Una biblioteca necesita potenciar componentes que no le pertenecen, por ejemplo conectándolos a un almacén o inyectándoles traducciones.
- La misma mejora configurada se aplica a muchos componentes, y expresarla como `export default withX(Component)` se lee con claridad.
- Quieres que el componente envuelto siga siendo una función pura de sus props para las pruebas, con la mejora aplicada solo al exportarlo.

## Cuándo no usarlo

- En código nuevo con componentes de función, donde un hook personalizado da los mismos datos. Los hooks evitan las capas de envoltorio y son más simples de tipar.
- Cuando quien llama debería elegir qué dibujar con los datos compartidos. Las [Render props](../render-props/) o un hook le dan ese control a quien llama; un HOC decide por él.
- Cuando apilarías más de dos o tres HOC. Los choques de nombres de props y el «infierno de envoltorios» en el árbol de componentes pesan más que el beneficio.
- Cuando los nombres de las props inyectadas podrían chocar con props que el componente ya usa. Los HOC combinan las props en silencio.
- Para datos que necesitan muchos descendientes. Un [Proveedor](../proveedor/) los comparte una sola vez en lugar de envolver a cada consumidor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica transversal vive en una sola función | Las props inyectadas son invisibles en el punto de llamada, así que los datos aparecen «de la nada» |
| Funciona igual con componentes de clase y de función | Las props de distintos HOC pueden chocar y sobrescribirse en silencio |
| Puede envolver el dibujado: proteger, reemplazar o decorar la salida | Cada HOC añade una capa al árbol de componentes y a las trazas de pila |
| Los componentes envueltos siguen siendo simples y se pueden probar sin el HOC | Tipar correctamente los HOC genéricos en TypeScript necesita `Omit` y conversiones de tipo |
| Configurable mediante fábricas y componible por anidamiento | Los métodos estáticos y las refs no pasan sin trabajo extra |

La tensión central está entre el encapsulamiento y la visibilidad. Un HOC esconde por completo su mecánica, y justo por eso es atractivo: el componente envuelto nunca ve la sesión ni el cliente de analítica. Pero ese mismo ocultamiento hace difícil saber de dónde vino una prop, y cuando tres HOC inyectan props cada uno, los choques son silenciosos. Los hooks movieron el equilibrio en 2019 al hacer explícita la lógica compartida en el punto de uso. Hoy recurre a un HOC cuando necesitas controlar si un componente se dibuja y cómo, no solo para darle datos.

## Notas de implementación

- **Nunca llames a un HOC dentro del render.** `const Enhanced = withX(Component)` dentro de una función de render crea un tipo de componente nuevo en cada render, así que React desmonta y vuelve a montar el subárbol y se pierde su estado.
- **No mutes la entrada.** Parchear `Wrapped.prototype` o sus métodos del ciclo de vida se rompe cuando dos HOC parchean el mismo método. Envuelve en su lugar.
- **Fija `displayName`.** `withPermission(refunds:issue)(RefundPanel)` en React DevTools es mucho más fácil de depurar que una fila de envoltorios anónimos.
- **Reenvía las refs cuando haga falta.** Una ref en el componente potenciado apunta al envoltorio, no al componente interno. Usa `forwardRef` en las versiones antiguas de React, o pasa `ref` como una prop normal en React 19.
- **Sube los estáticos de forma deliberada.** Los miembros estáticos de un componente de clase no se copian al envoltorio. El paquete `hoist-non-react-statics` existe para esto.
- **El orden importa.** Los HOC se componen de dentro hacia fuera. Una verificación de permisos que necesita `agent` debe aplicarse dentro del HOC que inyecta `agent`. Una pequeña función auxiliar `compose` (ver [Composición de funciones](../composición-de-funciones/)) hace explícito el orden.
- **Prueba las piezas por separado.** Prueba el componente envuelto con props simples, y prueba cada HOC envolviendo un componente trivial que dibuje sus props.

## Usos conocidos

- El `connect` de React Redux es el HOC más conocido: `connect(mapState, mapDispatch)(Component)` devuelve un componente suscrito al almacén.
- React Router hasta la versión 5 ofrecía `withRouter` para inyectar las props de la ruta.
- El `createFragmentContainer` de Relay envolvía los componentes con sus requisitos de datos en la API anterior a los hooks.
- El propio `React.memo` de React recibe un componente y devuelve un componente memoizado, lo que tiene forma de HOC.
- Muchas bibliotecas de internacionalización, de temas y de analítica ofrecían envoltorios `withTranslation`, `withTheme` o `withTracking` junto con sus hooks.

## Patrones relacionados

- [Función de orden superior](../función-de-orden-superior/): la idea de la programación funcional que un HOC aplica a los componentes.
- [Decorador](../decorador/): el patrón orientado a objetos que refleja un HOC: la misma interfaz, comportamiento envuelto.
- [Render props](../render-props/): la alternativa en la que quien llama proporciona una función de dibujo y conserva el control de la salida.
- [Componentes contenedores y de presentación](../componentes-contenedores-y-de-presentación/): los HOC como `connect` generan contenedores de forma automática.
- [Proveedor](../proveedor/): los HOC a menudo leen del contexto de un proveedor e inyectan el valor como props.
- [Mixin](../mixin/): el enfoque que React abandonó en favor de los HOC.
- [Composición de funciones](../composición-de-funciones/): la forma en que varios HOC se combinan en un solo potenciador.

## Referencias y lecturas adicionales

- Documentación de React (heredada), «Higher-Order Components». <https://legacy.reactjs.org/docs/higher-order-components.html>
- Dan Abramov, «Mixins Considered Harmful», blog de React, julio de 2016. <https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Sebastian Markbåge, «Higher-order Components», GitHub Gist. Un primer bosquejo de la idea. <https://gist.github.com/sebmarkbage/ef0bf1f338a7182b6775>
- Documentación de React (heredada), «Introducing Hooks». <https://legacy.reactjs.org/docs/hooks-intro.html>
- Documentación de React, «Reusing Logic with Custom Hooks». <https://react.dev/learn/reusing-logic-with-custom-hooks>
- Documentación de React Redux, «connect()». <https://react-redux.js.org/api/connect>
- Lydia Hallie y Addy Osmani, «HOC Pattern», en *Learning Patterns*, patterns.dev.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Decorator.
- Wikipedia, «Higher-order function». <https://en.wikipedia.org/wiki/Higher-order_function>
