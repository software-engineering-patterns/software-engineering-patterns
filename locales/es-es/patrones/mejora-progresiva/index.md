---
title: Mejora progresiva
slug: mejora-progresiva
category: user-interface
kind: pattern
summary: Construye una base que funcione para todos con HTML simple y viajes al servidor, y después pon encima CSS y JavaScript como mejoras para los navegadores que los admiten.
aliases:
  - PE
  - Mejora por capas
  - Progressive Enhancement
  - Layered Enhancement
tags:
  - resilience
  - accessibility
  - html
  - javascript
related:
  - degradación-elegante
  - renderizado-del-lado-del-servidor
  - arquitectura-de-islas
  - interfaz-optimista
  - generación-de-sitios-estáticos
  - alternativa-de-respaldo
---
# Mejora progresiva

## Resumen

La mejora progresiva parte del contenido y de la funcionalidad central entregados como HTML semántico que funciona en cualquier navegador, con cada acción gestionada por enlaces y formularios reales. La presentación (CSS) y el comportamiento (JavaScript) se añaden en capas, y se verifica que cada una esté admitida antes de usarla. Si una capa falta o falla, la persona usuaria cae a la capa de abajo en lugar de a una página rota.

## También conocido como

PE, mejora por capas (layered enhancement). A menudo se contrasta con la degradación elegante, que parte de la experiencia más rica y le va parcheando alternativas de respaldo para los clientes más débiles.

## Intención

Hacer que la tarea central de cada página funcione para cada persona usuaria, en cada dispositivo y en cada red, y tratar el comportamiento más rico como una mejora encima de esa base en lugar de como una condición previa para ella.

## Problema

Una cadena de supermercados permite que los clientes reserven un horario para recoger su pedido. La página se construyó como un widget dibujado en el cliente: un `<div>` que un script rellena con mosaicos en los que se puede hacer clic, cada uno conectado a una llamada a `fetch`. Funciona bien en los portátiles de quienes lo desarrollaron.

En producción, un pequeño porcentaje de las sesiones nunca completa una reserva. Los registros revelan varias causas. Algunos clientes van en trenes donde el bundle de 300 KB agota el tiempo a medias. Un proxy corporativo quita los scripts de un dominio desconocido. Una extensión del navegador lanza un error durante el arranque, lo que impide que el widget se dibuje. Una persona usuaria de lector de pantalla no puede seleccionar un mosaico, porque los mosaicos son elementos `<div>` sin roles ni compatibilidad con el teclado. Una tableta antigua no tiene una API que el bundle daba por hecho. Para todos estos clientes el resultado es el mismo: una caja vacía y ninguna forma de reservar.

A ninguno le faltaba un dispositivo capaz ni las ganas. Les faltaba lo único de lo que dependía el diseño: un script entregado y ejecutado a la perfección. Por eso el manual de servicios de GOV.UK les dice a los equipos que todos los servicios del gobierno deben seguir la mejora progresiva, aun cuando una parte del servicio necesite JavaScript.

## Contexto y fuerzas

- **La entrega no es fiable.** Las redes se caen, las CDN fallan, los proxies interfieren y las extensiones rompen las páginas. Los scripts son la capa más frágil, porque un solo error puede detenerlos todos.
- **Los dispositivos varían enormemente.** Los navegadores antiguos, los teléfonos de gama baja, los lectores de libros electrónicos y las tecnologías de asistencia visitan tu sitio.
- **El HTML es notablemente robusto.** Los navegadores ignoran lo que no entienden y aun así dibujan el resto. Los formularios y los enlaces funcionan desde los inicios de la web.
- **Las personas usuarias esperan una interacción rica.** La validación instantánea, la ausencia de recargas de página completa y las transiciones suaves ya son lo normal.
- **Los equipos construyen con herramientas que priorizan JavaScript.** Muchos frameworks hacen más fácil dibujar todo en el cliente que partir del HTML.
- **La accesibilidad es un requisito.** Los elementos semánticos traen gratis la compatibilidad con el teclado y la semántica para los lectores de pantalla; los widgets personalizados deben recrearlos a mano.

## Solución

Construye en tres capas, en este orden, y mantén cada una independiente de las capas de arriba.

1. **Contenido y función en HTML.** Usa elementos semánticos. Cada acción es un enlace (`<a href>`) o un formulario (`<form action method>`) que el servidor puede gestionar con una respuesta de página completa.
2. **Presentación en CSS.** El layout y los estilos mejoran el HTML. Usa consultas de características (`@supports`) para las técnicas más nuevas, para que los navegadores antiguos sigan recibiendo una página legible.
3. **Comportamiento en JavaScript.** Los scripts interceptan los mismos enlaces y formularios que usa la base, verifican que existan las características que necesitan y después ofrecen un camino más rico: actualizaciones en el lugar, validación en vivo, animaciones. Si una verificación falla o un script lanza un error, la base sigue funcionando.

Los participantes son:

- **Marcado base.** HTML semántico que lleva todo el contenido y todas las acciones.
- **Endpoints del servidor.** Gestionan los envíos de formularios simples y las navegaciones, y también pueden responder a las peticiones mejoradas (por ejemplo, con JSON o con fragmentos de HTML).
- **Detección de características.** Código que prueba las capacidades que necesita una mejora, en lugar de husmear los nombres de los navegadores.
- **Scripts de mejora.** [JavaScript no intrusivo](https://en.wikipedia.org/wiki/Unobtrusive_JavaScript) que se engancha a elementos existentes y nunca se convierte en la única forma de completar una tarea.

La mejora progresiva es un enfoque de diseño, no una técnica de dibujado. El [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/), la [Generación de sitios estáticos](../generación-de-sitios-estáticos/) y la [Arquitectura de islas](../arquitectura-de-islas/) la facilitan, porque todos entregan primero HTML. Una aplicación dibujada en el cliente todavía puede aplicarla dentro de sus propias fronteras, pero parte con desventaja.

## Estructura

```mermaid
flowchart TB
    subgraph Layer3[Layer 3: JavaScript behavior]
        JS[Intercept submit, fetch JSON, update in place]
    end
    subgraph Layer2[Layer 2: CSS presentation]
        CSS[Layout, styling, @supports for newer features]
    end
    subgraph Layer1[Layer 1: HTML content and function]
        Form[form method=post action=/pickup-slots] --> Server[Server handles POST, redirects]
    end
    Layer3 -->|enhances| Layer1
    Layer2 -->|styles| Layer1
    JS -. on failure, falls back to .-> Form
```

El formulario HTML es la base y habla con el servidor por su cuenta. El CSS le da estilo. El JavaScript, cuando carga y existen las características necesarias, intercepta el evento de envío y realiza la misma acción mediante `fetch`, actualizando la página en el lugar. Si el script no carga, lanza un error o detecta una característica faltante, deja el formulario en paz y el navegador lo envía de forma normal.

## Ejemplo

La base es un formulario dibujado en el servidor con botones de opción, uno por horario. Funciona sin nada de JavaScript. El gestor del servidor acepta tanto un envío de formulario normal como una petición mejorada, usando el encabezado `Accept` para distinguirlos.

```typescript
// server/pickup-slots.ts (a framework-neutral handler using web-standard Request and Response)
interface Slot { id: string; label: string; remaining: number }

declare function listSlots(storeId: string): Promise<Slot[]>;
declare function reserveSlot(customerId: string, slotId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
declare function escapeHtml(text: string): string;

export async function renderSlotForm(storeId: string, error?: string): Promise<string> {
  const slots = await listSlots(storeId);
  const options = slots
    .map((s) => `<label><input type="radio" name="slotId" value="${escapeHtml(s.id)}" required
      ${s.remaining === 0 ? "disabled" : ""}> ${escapeHtml(s.label)} (${s.remaining} left)</label>`)
    .join("");
  return `<form method="post" action="/pickup-slots" class="slot-picker">
    <fieldset><legend>Choose a pickup time</legend>${options}</fieldset>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <p class="status" aria-live="polite"></p>
    <button type="submit">Reserve slot</button>
  </form>`;
}

export async function handleReserve(request: Request, customerId: string): Promise<Response> {
  const form = await request.formData();
  const slotId = String(form.get("slotId") ?? "");
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const result = await reserveSlot(customerId, slotId);

  if (wantsJson) {
    return Response.json(result, { status: result.ok ? 200 : 409 });
  }
  if (result.ok) {
    return Response.redirect(new URL("/pickup-slots/confirmed", request.url), 303); // Post/Redirect/Get
  }
  const html = await renderSlotForm("store-42", result.reason);
  return new Response(html, { status: 409, headers: { "content-type": "text/html; charset=utf-8" } });
}
```

El script de mejora encuentra el formulario, verifica las características de las que depende y toma el control del envío. Envía el mismo `FormData` a la misma URL, así que hay un solo camino de código en el servidor que mantener. Cualquier fallo inesperado recurre a un envío normal.

```typescript
// client/enhance-slot-picker.ts
type ReserveResult = { ok: true } | { ok: false; reason: string };

function supportsEnhancement(): boolean {
  return "fetch" in window && "FormData" in window && "AbortSignal" in window && "timeout" in AbortSignal;
}

function enhanceSlotPicker(form: HTMLFormElement): void {
  const status = form.querySelector<HTMLElement>(".status");
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (!status || !button) return; // markup changed; keep the baseline

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Reserving...";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json()) as ReserveResult;
      if (result.ok) {
        window.location.assign("/pickup-slots/confirmed");
        return;
      }
      status.textContent = result.reason;
      button.disabled = false;
    } catch {
      // Network trouble or an unexpected response: let the browser do a normal post.
      form.submit();
    }
  });

  form.classList.add("is-enhanced"); // CSS can now style for the richer experience
}

if (supportsEnhancement()) {
  document.querySelectorAll<HTMLFormElement>("form.slot-picker").forEach(enhanceSlotPicker);
}
```

Fíjate en lo que el script no hace. No dibuja los horarios, no inventa su propio marcado ni llama a un endpoint al que la base no pueda llegar. Da por hecho que el HTML ya funciona y lo mejora. La clase `is-enhanced` permite que el CSS esconda los elementos que solo tienen sentido con scripts, para que un visitante sin mejora nunca vea un control que no hace nada.

## Cuándo usarlo

- Servicios de cara al público donde no puedes controlar el navegador, el dispositivo ni la red: gobierno, salud, banca, comercio, noticias.
- Tareas centrales como registrarse, buscar, comprar, reservar y pagar, que deben funcionar en malas condiciones.
- Sitios con obligaciones legales o éticas de accesibilidad.
- Sitios de contenido que ya dibujan HTML en el servidor o en tiempo de build, donde la base sale casi gratis.
- Equipos que quieren resiliencia frente a sus propios errores de scripts y a los fallos de terceros.

## Cuándo no usarlo

- Aplicaciones cuya función central es inherentemente del lado del cliente, como editores de imágenes, juegos, mapas, lienzos colaborativos en tiempo real o videollamadas. Ahí no existe una base de HTML con sentido; ofrece en su lugar un mensaje claro.
- Herramientas internas que se usan en una flota de navegadores conocida y administrada, donde el trabajo extra de la base compra poco.
- Aplicaciones que priorizan el funcionamiento sin conexión, cuyo valor principal viene del almacenamiento y la sincronización del lado del cliente.
- Prototipos y demostraciones desechables donde la velocidad de construcción importa más que el alcance. Replantéatelo antes del lanzamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las tareas centrales funcionan a pesar de los fallos de los scripts, las redes lentas y los dispositivos antiguos | Dos caminos (base y mejorado) que diseñar y probar |
| La accesibilidad mejora porque el HTML semántico lleva el significado y la compatibilidad con el teclado | Requiere gestión del lado del servidor para cada acción, no solo APIs JSON |
| El contenido se dibuja rápido y es fácil de indexar para los motores de búsqueda | Algunas interacciones ricas son incómodas de expresar primero como enlaces y formularios |
| Las mejoras se pueden entregar, quitar o fallar de forma independiente | Pelea con los comportamientos predeterminados de los frameworks que dibujan en el cliente |
| Fomenta una separación limpia entre contenido, presentación y comportamiento | Quienes diseñan deben planificar la experiencia base, no solo la ideal |

La tensión central está entre el alcance y la riqueza. Diseñar primero la base cuesta esfuerzo al principio y restringe cómo se construyen algunas interacciones. A cambio, cada mejora pasa a ser opcional, lo que significa que cada fallo en la capa de mejora es superable. Los equipos que se saltan la base normalmente descubren cuánto valía durante su primera caída de la CDN o su primera auditoría de accesibilidad.

## Notas de implementación

- **Empieza por el HTML, literalmente.** Construye y prueba la página con JavaScript deshabilitado antes de escribir el código de mejora.
- **Usa un solo camino en el servidor.** Deja que las peticiones mejoradas lleguen a los mismos endpoints con un encabezado `Accept` distinto, o devuelve fragmentos de HTML, para que las reglas de negocio vivan en un solo lugar.
- **Detecta características, no navegadores.** Prueba las APIs específicas que necesitas. Carga los scripts modernos con `<script type="module">`, que los navegadores antiguos ignoran.
- **Falla hacia la base.** Envuelve las mejoras para que una excepción deje intacto el comportamiento original, como hace el `catch` del ejemplo.
- **Conserva la semántica.** Si reemplazas un control nativo con uno personalizado, conserva los roles, las etiquetas, la gestión del foco y la compatibilidad con el teclado.
- **Distínguela de la degradación elegante.** La [Degradación elegante](../degradación-elegante/) en este catálogo describe un sistema en ejecución que suelta funcionalidades bajo estrés; en las discusiones de front end el término también nombra el enfoque de diseño de arriba hacia abajo que la mejora progresiva invierte.
- **Combínala con el optimismo con cuidado.** La [Interfaz optimista](../interfaz-optimista/) es una buena mejora siempre que el formulario de base siga funcionando sin ella.

## Usos conocidos

- El manual de servicios de GOV.UK exige que los servicios usen la mejora progresiva y documenta cómo construir así.
- Las acciones de formulario de Remix y de SvelteKit están diseñadas para que los formularios se envíen sin JavaScript y se mejoren cuando este carga.
- Hotwire (Turbo) y htmx interceptan los enlaces y formularios estándar para actualizar las páginas en el lugar, cayendo a la navegación normal si hace falta.
- Muchos sitios de contenido construidos con generadores estáticos o con la [Arquitectura de islas](../arquitectura-de-islas/) entregan primero HTML funcional y añaden scripts solo a widgets específicos.

## Patrones relacionados

- [Degradación elegante](../degradación-elegante/): reduce la funcionalidad ante fallos en tiempo de ejecución; la mejora progresiva diseña primero la versión reducida.
- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): entrega la base de HTML por petición.
- [Generación de sitios estáticos](../generación-de-sitios-estáticos/): entrega la base de HTML a partir de archivos construidos de antemano.
- [Arquitectura de islas](../arquitectura-de-islas/): aplica la mejora a componentes individuales con hidratación independiente.
- [Interfaz optimista](../interfaz-optimista/): una mejora que hace que las acciones se sientan instantáneas, puesta encima de un formulario que funciona.
- [Alternativa de respaldo](../alternativa-de-respaldo/): la idea general de resiliencia de una alternativa menor cuando el camino preferido falla.

## Referencias y lecturas adicionales

- Steven Champeon y Nick Finck, «Inclusive Web Design for the Future», presentación en SXSW Interactive, 2003. La charla que introdujo el término.
- Aaron Gustafson, «Understanding Progressive Enhancement», *A List Apart*, 2008. <https://alistapart.com/article/understandingprogressiveenhancement/>
- Aaron Gustafson, *Adaptive Web Design: Crafting Rich Experiences with Progressive Enhancement*, 2.ª edición, New Riders, 2015.
- Jeremy Keith, *Resilient Web Design*, 2016. <https://resilientwebdesign.com/>
- Government Digital Service, «Using progressive enhancement», GOV.UK Service Manual. <https://www.gov.uk/service-manual/technology/using-progressive-enhancement>
- MDN Web Docs, «Progressive enhancement» (glosario). <https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement>
- Documentación de SvelteKit, «Form actions». <https://svelte.dev/docs/kit/form-actions>
- Wikipedia, «Progressive enhancement». <https://en.wikipedia.org/wiki/Progressive_enhancement>
