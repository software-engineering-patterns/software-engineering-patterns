---
title: Sistemas autocontenidos
slug: sistemas-autocontenidos
category: architecture
kind: pattern
summary: Divide una aplicación grande en un puñado de aplicaciones web autónomas, cada una dueña de punta a punta de un dominio de negocio con su propia interfaz de usuario, su lógica y sus datos, integradas sobre todo mediante enlaces y eventos asíncronos.
aliases:
  - SCS
  - Sistemas autocontenidos
  - Self-Contained Systems
tags:
  - decomposition
  - web-architecture
  - team-autonomy
  - ui-integration
related:
  - arquitectura-de-microservicios
  - microfrontends
  - monolito-modular
  - contexto-delimitado
  - descomposición-por-capacidad-de-negocio
  - base-de-datos-por-servicio
  - transferencia-de-estado-transportada-por-eventos
  - mejora-progresiva
---
# Sistemas autocontenidos

## Resumen

Un sistema autocontenido (SCS, por sus siglas en inglés) es una aplicación web autónoma que cubre por completo un dominio de negocio: su propia interfaz de usuario, su propia lógica de negocio y su propio almacén de datos. Un sistema grande se construye con varios de ellos, normalmente de 5 a 25 y no cientos, cada uno con un solo equipo como dueño. Se integran principalmente en el navegador, mediante hipervínculos y fragmentos de página incluidos, y en el backend mediante mensajes asíncronos y datos replicados en lugar de llamadas síncronas.

## También conocido como

SCS. El enfoque lo describen y mantienen INNOQ y colaboradores en scs-architecture.org, y lo moldearon grandes reconstrucciones de comercio electrónico como la salida de otto.de de su tienda monolítica.

## Intención

Dejar que varios equipos construyan, desplieguen y operen partes de una aplicación web grande de forma independiente, de modo que cada parte pueda cumplir sus casos de uso principales aunque las demás estén caídas, cortando el sistema verticalmente según las líneas del dominio y manteniendo holgada la integración.

## Problema

Imagina un minorista en línea con una sola aplicación web grande: catálogo de productos, búsqueda, carrito de compras, pago, cuentas de clientes e historial de pedidos, todo en una base de código con una base de datos. Ocho equipos trabajan en ella. Cada publicación requiere coordinarlos a todos, una migración rota en el esquema de cuentas bloquea el arreglo urgente del equipo de pago, y el build tarda cuarenta minutos.

La jugada obvia son los microservicios, pero una versión común de esa jugada crea problemas nuevos. Los equipos dividen el backend en decenas de servicios pequeños mientras un equipo de frontend separado mantiene una sola aplicación de página única grande que los llama a todos. Ahora cada funcionalidad necesita un cambio en un servicio de backend y en el frontend compartido, así que los equipos siguen acoplados a través de la interfaz de usuario. Mostrar una página de pedido requiere llamadas síncronas a los servicios de pedidos, catálogo, precios y cuentas, así que si alguno está lento, la página está lenta; si alguno está caído, la página está rota. La organización tiene el coste operativo de un sistema distribuido y buena parte del acoplamiento del monolito (ver [Monolito distribuido](../monolito-distribuido/)).

## Contexto y fuerzas

- **Varios equipos necesitan moverse de forma independiente.** La coordinación de las publicaciones es el principal cuello de botella.
- **La mayoría de las funcionalidades pertenecen a un dominio de negocio.** Los cambios en el pago rara vez necesitan cambios en el catálogo.
- **La persona usuaria ve un solo producto.** La navegación, la apariencia y el inicio de sesión deben sentirse continuos entre las partes.
- **Las cadenas de llamadas síncronas son frágiles.** Cada dependencia en tiempo de ejecución multiplica la probabilidad de fallo y la latencia.
- **Algunos datos se necesitan en todas partes.** Los nombres y precios de los productos aparecen en el carrito, en los pedidos y en la búsqueda.
- **Demasiadas partes pequeñas cuestan.** Cientos de servicios necesitan una inversión en plataforma que muchas organizaciones no tienen.

## Solución

Descompón la aplicación verticalmente en sistemas autocontenidos, uno por dominio de negocio o [Contexto delimitado](../contexto-delimitado/). Cada SCS es una aplicación web completa con su propia interfaz, su lógica y su almacenamiento, desplegada de forma independiente y con un solo equipo como dueño. Las características que enumera scs-architecture.org se pueden resumir así:

- **Autónomo.** Un SCS contiene todos los datos, la lógica y el renderizado de la interfaz de su dominio y puede cumplir por su cuenta sus casos de uso principales.
- **Interfaz propia.** Sirve sus propias páginas web. No hay una capa de interfaz compartida entre sistemas, aunque las páginas pueden enlazarse entre sí.
- **Datos y lógica propios.** Cada SCS trae su propio almacenamiento; las copias redundantes de datos de otros sistemas están bien siempre que el dueño siga siendo la autoridad.
- **Dependencias asíncronas.** A los otros sistemas no se les llama de forma síncrona dentro del ciclo de solicitud y respuesta del propio SCS. Los datos de otros sitios se replican de antemano, o las solicitudes se acumulan en un búfer.
- **Un equipo.** Cada SCS tiene como dueño a un equipo, que tiene la última palabra sobre su código.
- **API de servicio opcional.** Un SCS puede ofrecer una API para apps móviles u otros sistemas, pero su cara principal es su interfaz web.
- **Nada de lógica de negocio compartida, poca infraestructura compartida.** Las bibliotecas como los drivers de bases de datos están bien; el código de dominio compartido no.

La integración ocurre de tres formas, en orden de preferencia:

1. **Enlaces.** La navegación de un SCS a otro es un hipervínculo simple, con redirecciones para devolver. Esto es la [hipermedia](https://en.wikipedia.org/wiki/Hypermedia) haciendo aquello para lo que fue diseñada.
2. **Transclusión.** Una página incluye un fragmento servido por otro SCS, como el encabezado con el estado de la sesión o un adelanto de un producto. Esto puede ocurrir en el servidor (Edge Side Includes, Server Side Includes) o en el navegador mediante un pequeño script que reemplaza un enlace con su contenido, lo que mantiene usable la página si el fragmento falla.
3. **Integración asíncrona en el backend.** Los sistemas publican eventos o feeds; los demás guardan copias locales de los datos que necesitan, una aplicación de la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) con [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency).

## Estructura

```mermaid
flowchart LR
    B[Browser] --> CAT
    B --> ORD
    B --> ACC
    subgraph CAT[Catalog SCS]
      CUI[Web UI] --> CL[Logic] --> CDB[(Catalog DB)]
    end
    subgraph ORD[Ordering SCS]
      OUI[Web UI] --> OL[Logic] --> ODB[(Orders DB +<br/>product replica)]
    end
    subgraph ACC[Account SCS]
      AUI[Web UI and header fragment] --> AL[Logic] --> ADB[(Accounts DB)]
    end
    CL -. product events .-> OL
    OUI -. links .-> CUI
    OUI -. transcludes header .-> AUI
```

El navegador habla directamente con cada SCS, normalmente a través de un proxy inverso que enruta por la ruta de la URL. El SCS de pedidos renderiza sus propias páginas; enlaza a las páginas de productos que sirve el SCS de catálogo e incluye el fragmento de encabezado que sirve el SCS de cuentas. Los datos de productos que necesita llegan de forma asíncrona como eventos del catálogo y se guardan localmente, así que mostrar y hacer pedidos funciona incluso mientras el catálogo se está volviendo a desplegar.

## Ejemplo

El TypeScript de abajo es parte de un SCS de pedidos. Consume los eventos de productos del SCS de catálogo hacia una réplica local, y sirve una página de pedido que enlaza al catálogo y hace transclusión del encabezado de cuentas. Usa los tipos estándar \`Request\` y \`Response\` de la Fetch API en lugar de un framework.

```typescript
// Local replica of catalog data, owned by the catalog SCS, copied here.
interface ProductSnapshot {
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductChanged {
  type: "ProductChanged";
  sku: string;
  name: string;
  priceCents: number;
  version: number;
}

interface ProductReplica {
  get(sku: string): Promise<ProductSnapshot | undefined>;
  upsertIfNewer(snapshot: ProductSnapshot): Promise<void>;
}

// Runs in the background; the catalog SCS can be down without affecting order pages.
export async function consumeCatalogEvents(events: AsyncIterable<ProductChanged>, replica: ProductReplica) {
  for await (const event of events) {
    await replica.upsertIfNewer({ sku: event.sku, name: event.name, priceCents: event.priceCents, version: event.version });
  }
}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order { id: string; customerId: string; placedAt: string; lines: OrderLine[] }

interface OrderStore {
  find(orderId: string, customerId: string): Promise<Order | undefined>;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function orderPageHandler(orders: OrderStore, products: ProductReplica) {
  return async (request: Request, customerId: string): Promise<Response> => {
    const orderId = new URL(request.url).pathname.split("/").pop() ?? "";
    const order = await orders.find(orderId, customerId);
    if (!order) return new Response("Order not found", { status: 404 });

    const rows = await Promise.all(
      order.lines.map(async (line) => {
        const product = await products.get(line.sku);
        const name = escapeHtml(product?.name ?? line.sku);
        // Link to the catalog SCS: navigation is the loosest integration there is.
        return `<tr><td><a href="/catalog/products/${encodeURIComponent(line.sku)}">${name}</a></td>
          <td>${line.quantity}</td><td>${money(line.unitPriceCents * line.quantity)}</td></tr>`;
      }),
    );
    const total = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);

    const html = `<!doctype html>
<html lang="en">
<head><title>Order ${escapeHtml(order.id)}</title><link rel="stylesheet" href="/assets/shop.css"></head>
<body>
  <!-- Transclusion: a script swaps this link for the account SCS fragment; without it, the link still works. -->
  <a href="/account/fragments/header" data-transclude>Your account</a>
  <main>
    <h1>Order ${escapeHtml(order.id)}</h1>
    <table>${rows.join("")}</table>
    <p>Total: ${money(total)}</p>
  </main>
  <script src="/assets/transclude.js" defer></script>
</body>
</html>`;
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  };
}
```

El pequeño script de transclusión del lado del cliente, normalmente compartido como un recurso estático, tiene este aspecto:

```typescript
// /assets/transclude.ts, compiled to transclude.js
for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-transclude]")) {
  fetch(link.href, { headers: { accept: "text/html" } })
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((html) => {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = html; // same-origin fragment served by the account SCS
      link.replaceWith(...wrapper.childNodes);
    })
    .catch(() => {
      // Leave the plain link in place: the order page still works.
    });
}
```

Fíjate en lo que la página de pedido no hace. No llama al catálogo ni al sistema de cuentas mientras se renderiza. Los nombres de los productos vienen de la réplica local, la navegación usa enlaces y el encabezado llega al navegador cuando la página ya es usable. Cualquiera de los otros sistemas puede estar caído o a mitad de un despliegue y los clientes todavía pueden ver sus pedidos. Fíjate en que las líneas del pedido guardan el precio unitario del momento de la compra; la réplica provee los nombres que se muestran, nunca los precios de los pedidos pasados.

## Cuándo usarlo

- Varios equipos construyen una aplicación web grande, y la coordinación entre ellos es el principal cuello de botella.
- El dominio se divide en un puñado de áreas de negocio claras (catálogo, pago, cuentas, preparación de pedidos) que en su mayoría cambian de forma independiente.
- El producto es principalmente una aplicación web, así que la integración de la interfaz mediante enlaces y fragmentos es natural.
- Estás reemplazando un monolito paso a paso y quieres que cada parte extraída sea una aplicación completa y útil.
- Quieres resiliencia ante caídas parciales sin construir ni operar cientos de servicios.

## Cuándo no usarlo

- Uno o dos equipos construyen todo; un [Monolito modular](../monolito-modular/) da la mayor parte de la estructura por mucho menos coste.
- La experiencia de usuario exige una integración estrecha y muy interactiva entre dominios en una sola pantalla, como un solo cliente rico donde todo se actualiza junto.
- Los consumidores principales son apps móviles u otras máquinas, no navegadores; la integración centrada en la interfaz compra poco.
- Los dominios están tan enredados que cada funcionalidad cruza las fronteras de los sistemas; arregla primero las fronteras del dominio.
- El negocio no puede tolerar la consistencia eventual entre las partes, por ejemplo un cambio de precio que deba aparecer en todas partes en el mismo instante.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los equipos entregan de punta a punta, incluida la interfaz, sin coordinación entre equipos | Una apariencia consistente entre sistemas requiere una guía de estilo y recursos compartidos |
| Los fallos se quedan dentro de un sistema; los demás siguen funcionando | Los datos replicados son eventualmente consistentes y necesitan fontanería de eventos |
| Menos unidades y más grandes que con microservicios, así que menos sobrecarga operativa | Cada sistema duplica algo de infraestructura: build, despliegue, supervisión |
| Las elecciones de tecnología pueden variar por sistema | Las páginas que cruzan dominios (paneles, una búsqueda combinada) son incómodas |
| Soporta la migración gradual desde un monolito | La transclusión requiere cuidado con el rendimiento, la caché y la seguridad |

La tensión central está entre la autonomía y una experiencia unificada. Las personas usuarias esperan un producto coherente, lo que tira hacia código de interfaz compartido y llamadas en vivo entre sistemas; los equipos necesitan independencia, lo que tira hacia aplicaciones separadas que saben poco unas de otras. SCS lo resuelve empujando la integración al punto más holgado que todavía funcione: enlaces antes que fragmentos, fragmentos antes que llamadas de backend, replicación asíncrona antes que consultas síncronas. La consistencia visual viene de una guía de estilo y de recursos estáticos compartidos en lugar de una base de código de frontend compartida.

## Notas de implementación

- **Traza las fronteras según los dominios.** Usa la [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) o los contextos delimitados. Un corte equivocado fuerza tráfico constante entre sistemas.
- **Enruta por la ruta de la URL.** Un proxy inverso que manda /catalog a un sistema y /orders a otro conserva un solo nombre de dominio y evita los problemas de origen cruzado con los fragmentos.
- **Comparte recursos, no código.** Un paquete versionado de CSS e iconos da una apariencia consistente sin acoplar los despliegues.
- **Haz que los fragmentos se degraden con elegancia.** Prefiere la [Mejora progresiva](../mejora-progresiva/): renderiza un enlace que funcione, y mejóralo a contenido incluido cuando sea posible.
- **Replica con versiones.** Los eventos deberían llevar una versión o una marca de tiempo para que la réplica pueda ignorar las actualizaciones fuera de orden, como hace `upsertIfNewer`.
- **La autenticación es infraestructura compartida.** El [Inicio de sesión único](../inicio-de-sesión-único/) con tokens o cookies válidos entre sistemas es una de las pocas cosas que vale la pena centralizar.
- **Un SCS puede contener microservicios por dentro.** Ese es un detalle de implementación del equipo dueño.

## Usos conocidos

- otto.de, un gran minorista en línea alemán, reconstruyó su tienda a principios de los años 2010 como sistemas verticales independientes por dominio de negocio, una arquitectura muy citada como ejemplo de SCS.
- El sitio scs-architecture.org mantiene una lista de casos de estudio publicados por organizaciones que usan el enfoque.
- INNOQ, cuyos consultores mantienen el sitio de SCS, ha aplicado y documentado el enfoque en proyectos con clientes.

## Patrones relacionados

- [Arquitectura de microservicios](../arquitectura-de-microservicios/): SCS se puede ver como una especialización: menos unidades y más grandes, que incluyen su interfaz y evitan las llamadas síncronas entre sí.
- [Microfrontends](../microfrontends/): divide el frontend por equipo; SCS va más allá al hacer de cada parte una aplicación completa con su propio backend y sus datos.
- [Monolito modular](../monolito-modular/): las mismas fronteras de dominio dentro de una unidad desplegable, a menudo un buen primer paso hacia SCS.
- [Contexto delimitado](../contexto-delimitado/): el concepto del diseño guiado por el dominio que normalmente define el alcance de un SCS.
- [Base de datos por servicio](../base-de-datos-por-servicio/): los SCS siguen la misma regla de ser dueños de sus datos.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): cómo un SCS mantiene copias locales de los datos de otros sistemas.
- [Arquitectura de cortes verticales](../arquitectura-de-cortes-verticales/): la misma idea del corte vertical al nivel de las funcionalidades dentro de una base de código.
- [Monolito distribuido](../monolito-distribuido/): el modo de fallo que SCS está diseñado para evitar.

## Referencias y lecturas adicionales

- INNOQ y colaboradores, «Self-contained Systems». <https://scs-architecture.org/>
- INNOQ y colaboradores, «SCS vs. Microservices». <https://scs-architecture.org/vs-ms.html>
- Eberhard Wolff, *Microservices: Flexible Software Architecture*, Addison-Wesley, 2016.
- Michael Geers, *Micro Frontends in Action*, Manning, 2020. <https://www.manning.com/books/micro-frontends-in-action>
- Cam Jackson, «Micro Frontends», martinfowler.com, 2019. <https://martinfowler.com/articles/micro-frontends.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- «ROCA: Resource-oriented Client Architecture», recomendaciones para el frontend web que a menudo se combinan con SCS. <https://roca-style.org/>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly Media, 2021.
