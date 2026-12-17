---
title: Controlador de aplicación
slug: controlador-de-aplicación
category: enterprise-application
kind: pattern
summary: Centraliza la navegación entre pantallas y el flujo de la aplicación en un objeto que decide qué lógica de dominio ejecutar y qué vista mostrar después, según la solicitud y el estado actual de la interacción.
aliases:
  - Controlador de flujo
  - Application Controller
  - Flow Controller
tags:
  - web
  - presentation
  - navigation
  - workflow
  - poeaa
related:
  - controlador-frontal
  - controlador-de-página
  - estado
  - máquina-de-estados-finitos
  - comando
  - modelo-vista-controlador
  - capa-de-servicio
  - vista-de-plantilla
---
# Controlador de aplicación

## Resumen

Un controlador de aplicación es un objeto de la capa de presentación que es dueño del flujo de una interacción: dado lo que la persona usuaria acaba de hacer y en qué parte de un proceso está, decide qué pieza de lógica de dominio ejecutar y qué pantalla mostrar después. Los controladores de entrada (un [Controlador frontal](../controlador-frontal/) o un [Controlador de página](../controlador-de-página/)) gestionan los detalles de HTTP y luego le preguntan al controlador de aplicación «¿y ahora qué?». Las reglas de navegación dejan de estar dispersas entre manejadores y plantillas y se convierten en un solo modelo que puedes leer, probar y cambiar.

## También conocido como

Controlador de flujo (Flow Controller). Los frameworks a menudo llaman a lo mismo un flujo, un asistente, una conversación o una definición de proceso.

## Intención

Separar la lógica que decide el orden de las pantallas y las acciones del código que analiza las solicitudes y del código que genera las vistas, para que la navegación compleja o dependiente del estado viva en un solo lugar.

## Problema

Piensa en un portal de devoluciones de una tienda en línea. Un cliente inicia una devolución, elige los artículos y da un motivo. Si el motivo es «dañado», debe subir fotos antes de continuar. Luego elige un reembolso o un cambio. Un cambio lleva a una pantalla para elegir la talla o el color de reemplazo; un reembolso de un pedido pagado con tarjeta de regalo se salta la pantalla de método de pago; los pedidos por encima de cierto valor necesitan una pantalla de confirmación con las opciones de etiqueta de envío de la devolución. Los clientes pueden volver atrás, y una persona de soporte que usa el mismo flujo por teléfono puede saltarse el paso de las fotos.

En la primera versión, cada manejador de página contiene su propia lógica de «¿a dónde sigue?»: el manejador del motivo revisa si es «dañado» y redirige a las fotos, el manejador de las fotos redirige a la página de resolución, el manejador de la resolución revisa el tipo de pago, y así sucesivamente. Las plantillas contienen enlaces de «Volver» con URLs fijas. Ahora el negocio agrega una regla: los artículos peligrosos (baterías, aerosoles) no pueden enviarse de vuelta y necesitan una confirmación de desecho. Para implementarla tocas cinco manejadores y tres plantillas, y aun así no estás seguro de que cada camino del flujo sea válido, porque el flujo no existe en ninguna parte como un todo. Es una propiedad emergente de las redirecciones.

## Contexto y fuerzas

- **El orden de las pantallas depende del estado.** Las respuestas anteriores, el rol de la persona usuaria y los objetos de dominio involucrados cambian lo que sigue.
- **La lógica de flujo no es ni HTTP ni lógica de dominio.** No pertenece al análisis de solicitudes, y el modelo de dominio no debería saber de pantallas.
- **Los flujos cambian a menudo.** Los equipos de producto agregan pasos, los reordenan e introducen ramas; quieres que esos cambios sean locales.
- **La visibilidad ayuda.** Un flujo que puedes imprimir como tabla o diagrama es uno que puedes revisar con el negocio y probar de forma exhaustiva.
- **La indirección tiene un coste.** Para una navegación lineal o trivial, una capa de controlador extra es pura sobrecarga.
- **El mismo flujo puede tener varios front ends.** Un asistente web y una consola de agentes podrían compartir reglas de navegación y generar la salida de forma distinta.

## Solución

Introduce un controlador de aplicación que contenga dos tipos de conocimiento: qué comando de dominio ejecutar en respuesta a un evento, y qué vista presentar después. Los controladores de entrada traducen una solicitud a un evento (por ejemplo, «motivo enviado») más datos, y luego delegan en el controlador de aplicación. Este consulta su estado actual, ejecuta el comando apropiado, elige el siguiente estado y devuelve la vista que hay que generar. Luego el controlador de entrada genera esa vista.

Los participantes son:

- **Controlador de entrada**: un controlador frontal o un controlador de página que gestiona la mecánica de la solicitud y la respuesta.
- **Controlador de aplicación**: contiene la definición del flujo y el estado actual de la interacción, y decide el siguiente comando y la siguiente vista.
- **Comandos de dominio**: operaciones contra el dominio o la [Capa de servicio](../capa-de-servicio/) (registrar un motivo, adjuntar fotos, crear un cambio). Siguen el patrón [Comando](../comando/).
- **Vistas**: lo que la persona usuaria ve después, identificado por nombre para que el controlador no dependa de la tecnología de presentación.
- **Estado del flujo**: dónde está la persona usuaria en la interacción, guardado en la sesión, en una base de datos o en un token.

Los flujos así se modelan de forma natural como una [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine): los estados son pantallas, los eventos son acciones de la persona usuaria y las guardas eligen entre ramas. La definición del flujo puede ser código ordinario o metadatos interpretados en tiempo de ejecución, y una aplicación grande normalmente tiene varios controladores de aplicación, uno por caso de uso, en lugar de uno gigante.

¿En qué se diferencia de sus vecinos? Un controlador frontal responde «¿qué manejador recibe esta solicitud?»; un controlador de aplicación responde «dado lo que acaba de pasar, ¿qué sigue?». El patrón [Estado](../estado/) permite que un objeto cambie su propio comportamiento según su estado; un controlador de aplicación puede usar Estado o una tabla de estados internamente, pero su trabajo es la navegación en la capa de presentación.

## Estructura

```mermaid
flowchart LR
    U[Browser] --> IC[Input controller]
    IC -->|event + data| AC[Application controller]
    AC -->|lookup state + event| FD[(Flow definition)]
    AC -->|run| CMD[Domain command]
    CMD --> SVC[Service layer]
    AC -->|next view name| IC
    IC -->|render| V[View]
    V --> U
```

El controlador de entrada nunca decide la navegación. Convierte HTTP en un evento y lo entrega. El controlador de aplicación busca la transición para el estado y el evento actuales, ejecuta el comando con su guarda, registra el estado nuevo y devuelve un nombre de vista con un modelo. La definición del flujo son datos que el controlador interpreta, así que puede listarse, diagramarse y probarse sin un navegador.

## Ejemplo

El flujo de devoluciones se define como una tabla de estados. Cada estado nombra su vista y, para cada evento, una acción de dominio opcional más una lista ordenada de transiciones con guardas. El controlador es genérico y no sabe nada de devoluciones.

```typescript
type ReturnState =
  | "selectItems" | "reason" | "photos" | "resolution"
  | "exchangeOptions" | "hazardousDisposal" | "confirm" | "done";

type ReturnEvent = "submit" | "back";

interface ReturnDraft {
  returnId: string;
  orderTotalCents: number;
  items: { sku: string; quantity: number; hazardous: boolean }[];
  reason?: "damaged" | "wrongSize" | "changedMind";
  resolution?: "refund" | "exchange";
  actorRole: "customer" | "agent";
}

interface Transition<S extends string, M> {
  to: S;
  when?: (model: M) => boolean; // first matching transition wins
}

interface EventHandler<S extends string, M> {
  action?: (model: M, input: unknown) => Promise<M>; // domain command
  next: Transition<S, M>[];
}

interface StateDef<S extends string, E extends string, M> {
  view: string;
  on: Partial<Record<E, EventHandler<S, M>>>;
}

type FlowDefinition<S extends string, E extends string, M> = Record<S, StateDef<S, E, M>>;

class ApplicationController<S extends string, E extends string, M> {
  constructor(private readonly flow: FlowDefinition<S, E, M>) {}

  async handle(current: S, event: E, model: M, input: unknown): Promise<{ state: S; view: string; model: M }> {
    const handler = this.flow[current].on[event];
    if (!handler) throw new Error(`Event "${event}" is not allowed in state "${current}"`);

    const updated = handler.action ? await handler.action(model, input) : model;
    const transition = handler.next.find((t) => t.when?.(updated) ?? true);
    if (!transition) throw new Error(`No transition from "${current}" on "${event}"`);

    return { state: transition.to, view: this.flow[transition.to].view, model: updated };
  }
}
```

Las guardas se ejecutan después de la acción, así que ven la respuesta que la persona usuaria acaba de dar. El flujo de devoluciones en sí se lee casi como la descripción del negocio, y cada acción delega en un servicio que hace el trabajo real.

```typescript
declare const returns: {
  recordItems(id: string, input: unknown): Promise<ReturnDraft>;
  recordReason(id: string, input: unknown): Promise<ReturnDraft>;
  attachPhotos(id: string, input: unknown): Promise<ReturnDraft>;
  recordResolution(id: string, input: unknown): Promise<ReturnDraft>;
  chooseReplacement(id: string, input: unknown): Promise<ReturnDraft>;
  acknowledgeDisposal(id: string, input: unknown): Promise<ReturnDraft>;
  submit(id: string): Promise<ReturnDraft>;
};

const hasHazardous = (m: ReturnDraft) => m.items.some((i) => i.hazardous);
const needsPhotos = (m: ReturnDraft) => m.reason === "damaged" && m.actorRole === "customer";
const wantsExchange = (m: ReturnDraft) => m.resolution === "exchange";

const returnsFlow: FlowDefinition<ReturnState, ReturnEvent, ReturnDraft> = {
  selectItems: {
    view: "returns/select-items",
    on: { submit: { action: (m, i) => returns.recordItems(m.returnId, i), next: [{ to: "reason" }] } },
  },
  reason: {
    view: "returns/reason",
    on: {
      submit: {
        action: (m, i) => returns.recordReason(m.returnId, i),
        next: [{ to: "photos", when: needsPhotos }, { to: "resolution" }],
      },
      back: { next: [{ to: "selectItems" }] },
    },
  },
  photos: {
    view: "returns/photos",
    on: {
      submit: { action: (m, i) => returns.attachPhotos(m.returnId, i), next: [{ to: "resolution" }] },
      back: { next: [{ to: "reason" }] },
    },
  },
  resolution: {
    view: "returns/resolution",
    on: {
      submit: {
        action: (m, i) => returns.recordResolution(m.returnId, i),
        next: [
          { to: "hazardousDisposal", when: hasHazardous },
          { to: "exchangeOptions", when: wantsExchange },
          { to: "confirm" },
        ],
      },
      back: { next: [{ to: "photos", when: needsPhotos }, { to: "reason" }] },
    },
  },
  hazardousDisposal: {
    view: "returns/hazardous-disposal",
    on: {
      submit: {
        action: (m, i) => returns.acknowledgeDisposal(m.returnId, i),
        next: [{ to: "exchangeOptions", when: wantsExchange }, { to: "confirm" }],
      },
      back: { next: [{ to: "resolution" }] },
    },
  },
  exchangeOptions: {
    view: "returns/exchange-options",
    on: {
      submit: { action: (m, i) => returns.chooseReplacement(m.returnId, i), next: [{ to: "confirm" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  confirm: {
    view: "returns/confirm",
    on: {
      submit: { action: (m) => returns.submit(m.returnId), next: [{ to: "done" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  done: { view: "returns/done", on: {} },
};

export const returnsController = new ApplicationController(returnsFlow);
```

El controlador de entrada, aquí un comando registrado con un controlador frontal, solo traduce HTTP a un evento y genera el resultado. El estado del flujo vive en un almacenamiento del lado del servidor indexado por el ID de la devolución.

```typescript
declare const flowSessions: {
  load(returnId: string): Promise<{ state: ReturnState; model: ReturnDraft }>;
  save(returnId: string, state: ReturnState, model: ReturnDraft): Promise<void>;
};
declare function render(view: string, model: ReturnDraft): string;

async function postReturnStep(returnId: string, form: Record<string, unknown>): Promise<string> {
  const session = await flowSessions.load(returnId);
  const event: ReturnEvent = form.action === "back" ? "back" : "submit";
  const next = await returnsController.handle(session.state, event, session.model, form);
  await flowSessions.save(returnId, next.state, next.model);
  return render(next.view, next.model);
}
```

Agregar la regla de los artículos peligrosos tocó dos listas de transiciones y agregó un estado. El manejador y las plantillas existentes no cambiaron. Mejor aún, puedes escribir una prueba que recorra cada estado y evento de `returnsFlow` y verifique que se puede llegar a `done` desde `selectItems` en cada combinación de guardas, y que ningún estado es un callejón sin salida. Observa también que «volver atrás» desde la pantalla de resolución también es una transición con guarda: a una persona de soporte que se saltó el paso de las fotos no se le manda de vuelta a él.

## Cuándo usarlo

- La siguiente pantalla depende del estado del dominio, de respuestas anteriores o del rol de la persona usuaria, y esas reglas están cambiando.
- Se llega al mismo proceso de varios pasos desde varios puntos de entrada o interfaces de usuario (web para clientes, consola de agentes, móvil).
- Necesitas admitir «volver atrás», «continuar después» o enlaces profundos a la mitad de un proceso sin romper invariantes.
- Quieres que personas que no desarrollan puedan revisar las reglas de navegación, como una tabla o un diagrama generado.
- Los manejadores de página han acumulado lógica de redirección que duplica condiciones de otros manejadores.

## Cuándo no usarlo

- La navegación es simple y mayormente estática, como una página de lista que enlaza a páginas de detalle. Los hipervínculos ya son un mecanismo de flujo perfectamente bueno.
- Aplicaciones de una sola página donde el cliente es dueño de la navegación; pon la lógica del flujo en el enrutador del cliente o en una máquina de estados del lado del cliente en lugar de un controlador del lado del servidor.
- El «flujo» es en realidad un proceso de negocio de larga duración que involucra varios sistemas y días de tiempo transcurrido. Eso es asunto de un flujo de trabajo o de una [Saga](../saga/), no de la navegación de presentación.
- Como sustituto de la lógica de dominio. Si las guardas empiezan a codificar reglas de precios o de elegibilidad, muévelas al dominio y deja que la guarda le pregunte al dominio.
- Cuando basta con un [Controlador frontal](../controlador-frontal/) porque cada solicitud corresponde a una acción y una vista sin ramas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de navegación está en un solo lugar y puede revisarse como un todo | Otra capa entre la solicitud y el dominio |
| Los flujos se pueden probar sin HTTP ni generación de vistas | Las definiciones de flujo en metadatos pueden desincronizarse del código y perder la seguridad de tipos |
| Los controladores de entrada y las vistas se mantienen simples y reutilizables | El estado del flujo guardado en el servidor complica el escalado, el botón de volver atrás y las múltiples pestañas |
| Varios front ends pueden compartir las mismas reglas de flujo | Los motores de flujo genéricos tientan a los equipos a construir un lenguaje de programación en la configuración |
| Admite con limpieza volver atrás, continuar después y atajos específicos por rol | Excesivo para una navegación lineal o guiada por hipervínculos |

La tensión central está entre el flujo explícito y centralizado y la navegación natural y descentralizada de la web. El hipertexto ya permite que cada página enlace a la siguiente, y a menudo eso basta. Un controlador de aplicación rinde frutos cuando los enlaces dejan de ser estáticos: cuando dependen del estado y cuando equivocarse tiene un coste. Mantén la definición en código tipado, mantén las guardas como preguntas simples al dominio y resiste la tentación de convertir el controlador en un motor de flujos de trabajo general.

## Notas de implementación

- **Elige dónde vive el estado del flujo.** El almacenamiento de sesión en el servidor es simple, pero se rompe con varias pestañas; poner el estado en la URL o en un campo de formulario firmado hace que el flujo sobreviva a los reinicios y tolere el botón de volver atrás.
- **Valida el estado actual en cada solicitud.** Una persona usuaria puede volver a enviar un formulario viejo. Rechaza los eventos que no son válidos desde el estado guardado en lugar de confiar en campos ocultos.
- **Prefiere el código tipado sobre XML o YAML.** Las definiciones de flujo tipadas detectan en tiempo de compilación las vistas faltantes y los estados mal escritos.
- **Genera un diagrama.** Recorrer la definición para emitir un diagrama de Mermaid o Graphviz mantiene honesta la documentación.
- **Prueba de forma exhaustiva.** Los flujos son grafos pequeños; una prueba puede enumerar cada estado y evento y verificar la alcanzabilidad y la terminación.
- **Asocia las acciones a los eventos, no a los estados.** A un estado se puede entrar desde varias pantallas; ejecutar la acción en el evento que envió los datos mantiene cada acción ligada al formulario que produjo su entrada.

## Usos conocidos

- Spring Web Flow define las conversaciones web de varios pasos como flujos de estados y transiciones, separados de los controladores de Spring MVC.
- Struts 1 usaba una configuración `ActionMapping` con forwards con nombre para decidir qué vista seguía a cada acción, una forma ligera de controlador de aplicación.
- Las reglas de navegación de JavaServer Faces y su funcionalidad Faces Flows asocian los resultados de las acciones con la siguiente vista.
- XState y otras bibliotecas parecidas de statecharts se usan a menudo como controladores de aplicación del lado del cliente para asistentes y flujos de pago.

## Patrones relacionados

- [Controlador frontal](../controlador-frontal/): el punto de entrada único que a menudo delega las decisiones de navegación en un controlador de aplicación.
- [Controlador de página](../controlador-de-página/): un controlador de entrada alternativo que también puede delegar en un controlador de aplicación.
- [Estado](../estado/): una forma de implementar el comportamiento dependiente del estado dentro del controlador.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): el modelo que sigue la mayoría de las definiciones de flujo.
- [Comando](../comando/): la forma de las acciones de dominio que dispara el controlador.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el controlador de aplicación refina el papel del «controlador» en gestión de entrada y flujo.
- [Capa de servicio](../capa-de-servicio/): a donde los comandos deberían enviar su trabajo real.
- [Vista de plantilla](../vista-de-plantilla/): una forma común de generar la vista que elige el controlador.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 14, «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Application Controller», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/applicationController.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003, que incluye un patrón Application Controller para J2EE.
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Página del proyecto Spring Web Flow. <https://spring.io/projects/spring-webflow>
- Stately, documentación de XState. <https://stately.ai/docs>
- David Harel, «Statecharts: A Visual Formalism for Complex Systems», *Science of Computer Programming*, 8(3), 1987.
- Wikipedia, «Finite-state machine». <https://en.wikipedia.org/wiki/Finite-state_machine>
