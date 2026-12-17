---
title: Versionado de API
slug: versionado-de-api
category: api-design
kind: pattern
summary: Dale a una API un identificador de versión explícito para que los cambios incompatibles salgan bajo una versión nueva mientras los clientes existentes conservan el contrato con el que fueron construidos.
aliases:
  - Identificador de versión
  - API versionada
  - API Versioning
  - Version Identifier
  - Versioned API
tags:
  - api
  - compatibility
  - evolution
  - http
related:
  - deprecación-de-api
  - expandir-y-contraer
  - lector-tolerante
  - negociación-de-contenido
  - contratos-dirigidos-por-el-consumidor
  - diseño-orientado-a-recursos
  - hateoas
  - adaptador
---
# Versionado de API

## Resumen

El versionado de API le adjunta una versión explícita a cada petición, en la ruta de la URL, en un encabezado, en un parámetro de consulta o en el tipo de medio, para que el servidor sepa qué contrato espera el cliente. Los cambios compatibles salen dentro de una versión; los incompatibles salen bajo una versión nueva, y la antigua sigue funcionando hasta que se retira. Es el mecanismo que permite que una API cambie de opinión sin romper a los clientes que ya dependen de ella.

## También conocido como

Identificador de versión (Version Identifier, el nombre en *Patterns for API Design* de Zimmermann y sus colegas). Las variantes a menudo se nombran según dónde vive la versión: versionado en la URI, versionado en un encabezado, versionado en el tipo de medio y versionado basado en fechas.

## Intención

Permitir que una API evolucione, incluidos los cambios incompatibles, dándole a la vez a cada cliente existente un contrato estable y un camino predecible y anunciado hacia el nuevo.

## Problema

La API de envíos de una empresa de logística devuelve los pesos como un número de kilogramos: `"weight": 12.5`. Un cliente grande de Estados Unidos pide libras, y el equipo de producto decide que el diseño limpio es un objeto: `"weight": { "value": 12.5, "unit": "KG" }`. El cambio se integra un martes. El miércoles por la mañana, tres almacenes socios dejaron de imprimir etiquetas, porque sus integraciones leen `weight` como un número y ahora reciben `[object Object]`. Uno de ellos es una impresora de etiquetas de función fija cuyo firmware se actualiza dos veces al año.

El equipo revierte y lo intenta de nuevo con un campo nuevo, `weightDetail`, junto al antiguo. Eso funciona, pero la siguiente petición es más difícil: el enum `status` necesita dividir `IN_TRANSIT` en tres valores, una regla de validación debe hacerse más estricta y la llamada `createShipment` debería exigir una declaración aduanera para los paquetes internacionales. Ninguno de esos cambios se puede hacer compatible añadiendo campos. El equipo necesita una forma de cambiar el contrato para los clientes nuevos mientras las impresoras de etiquetas conservan el antiguo.

## Contexto y fuerzas

- **No controlas los calendarios de actualización de los clientes.** Los socios, las aplicaciones móviles y los dispositivos embebidos se actualizan en sus propios tiempos, a veces nunca.
- **La mayoría de los cambios pueden ser compatibles.** Añadir campos opcionales, recursos nuevos y valores nuevos de enum (para clientes tolerantes) no necesita una versión nueva, y cada versión nueva que creas tiene un coste.
- **Algunos cambios no pueden ser compatibles.** Renombrar o quitar campos, cambiar tipos, endurecer la validación y cambiar el comportamiento predeterminado rompen a alguien.
- **Cada versión viva cuesta dinero.** Cada una necesita pruebas, documentación, soporte y parches de seguridad.
- **La versión no debe ser ambigua.** Una petición que no dice qué contrato espera terminará recibiendo el equivocado.
- **La infraestructura necesita verla.** Los gateways, las cachés y el enrutamiento son más simples si la versión es visible en la URL.

## Solución

Elige un solo lugar para el identificador de versión, define con precisión qué cuenta como un cambio incompatible y sirve cada versión admitida desde una sola base de código.

1. **Elige un esquema de versiones.** Las opciones comunes:
   - **Versión mayor en la ruta**: `/v1/shipments`, `/v2/shipments`. Visible, amigable con las cachés, fácil de enrutar. La AIP-185 de Google exige esta forma, exponiendo solo la versión mayor.
   - **Encabezado o parámetro de consulta**: `Api-Version: 2025-06-01` o `?api-version=2025-06-01`. Mantiene estables las URLs entre versiones. Las guías de la API REST de Azure usan un parámetro de consulta `api-version` obligatorio que lleva una fecha.
   - **Tipo de medio**: `Accept: application/vnd.example.shipment.v2+json`, negociado mediante la [Negociación de contenido](../negociación-de-contenido/). Preciso, pero incómodo para las personas y para las herramientas.
   - **Cuentas fijadas por fecha**: cada cliente queda fijado a la versión de la API vigente cuando se integró por primera vez y puede sobrescribirla en cada petición. Stripe popularizó este enfoque.
2. **Define la política de compatibilidad.** Escribe qué puede cambiar dentro de una versión (los cambios aditivos) y qué requiere una nueva. La AIP-180 de Google es un ejemplo detallado de una política así.
3. **Implementa las versiones como transformaciones, no como bifurcaciones.** Conserva un solo modelo de dominio actual y un solo gestor actual. Las versiones más antiguas son capas delgadas de [Adaptador](../adaptador/) que traducen las peticiones hacia arriba, a la forma actual, y las respuestas hacia abajo, a la forma antigua.
4. **Anuncia los ciclos de vida.** Cada versión tiene una ventana de soporte. El retiro sigue el proceso descrito en [Deprecación de API](../deprecación-de-api/), usando señales como los encabezados de respuesta `Deprecation` (RFC 9745) y `Sunset` (RFC 8594).

Los participantes son:

- **Identificador de versión**: el token que envía el cliente y con el que enruta el servidor.
- **Contrato actual**: la representación y el comportamiento más nuevos, implementados por el gestor real.
- **Transformadores de versión**: funciones pequeñas y ordenadas que convierten entre versiones adyacentes.
- **Resolvedor de versión**: lee el identificador (o el predeterminado fijado del cliente) y elige la cadena de transformadores.
- **Política de compatibilidad**: las reglas escritas que deciden si un cambio necesita siquiera una versión nueva.

## Estructura

```mermaid
flowchart LR
    C1["Client pinned to 2024-03-01"] --> R["Version resolver"]
    C2["Client on 2025-06-01"] --> R
    R --> H["Current handler (latest contract)"]
    H --> T2["Transformer: 2025-06-01 to 2024-09-15"]
    T2 --> T1["Transformer: 2024-09-15 to 2024-03-01"]
    T1 --> C1
    H --> C2
```

El gestor siempre produce la representación más reciente. Una respuesta para un cliente más antiguo pasa por los transformadores que hay entre la versión más reciente y la versión del cliente, del más nuevo al más antiguo, y cada uno deshace exactamente un cambio incompatible. Las peticiones fluyen en sentido contrario a través de las transformaciones inversas. Añadir una versión significa añadir un transformador, y retirar una versión significa borrar uno. El coste de mantener versiones antiguas se mantiene proporcional al número de cambios incompatibles, no al número de endpoints multiplicado por las versiones.

## Ejemplo

La API de envíos usa versiones basadas en fechas enviadas en un encabezado `Api-Version`, con un predeterminado por cuenta. Desde la versión admitida más antigua ha habido dos cambios incompatibles: `weight` pasó a ser un objeto, y `IN_TRANSIT` se dividió en estados más finos.

```typescript
type ApiVersion = "2024-03-01" | "2024-09-15" | "2025-06-01";

const VERSIONS: readonly ApiVersion[] = ["2024-03-01", "2024-09-15", "2025-06-01"];
const LATEST: ApiVersion = "2025-06-01";

type ShipmentStatus = "CREATED" | "PICKED_UP" | "IN_LINEHAUL" | "OUT_FOR_DELIVERY" | "DELIVERED";

// The current (latest) representation.
interface Shipment {
  id: string;
  status: ShipmentStatus;
  weight: { value: number; unit: "KG" | "LB" };
  destinationCountry: string;
}

type Json = Record<string, unknown>;

interface VersionChange {
  // The version that introduced the change; responses for older clients are downgraded.
  introducedIn: ApiVersion;
  description: string;
  downgradeShipment(shipment: Json): Json;
}

const CHANGES: readonly VersionChange[] = [
  {
    introducedIn: "2024-09-15",
    description: "weight became an object with value and unit",
    downgradeShipment(shipment) {
      const weight = shipment.weight as Shipment["weight"];
      const kilograms = weight.unit === "KG" ? weight.value : Math.round(weight.value * 0.45359237 * 1000) / 1000;
      return { ...shipment, weight: kilograms };
    },
  },
  {
    introducedIn: "2025-06-01",
    description: "IN_TRANSIT split into PICKED_UP, IN_LINEHAUL, and OUT_FOR_DELIVERY",
    downgradeShipment(shipment) {
      const inTransit: readonly string[] = ["PICKED_UP", "IN_LINEHAUL", "OUT_FOR_DELIVERY"];
      return inTransit.includes(shipment.status as string) ? { ...shipment, status: "IN_TRANSIT" } : shipment;
    },
  },
];

export class UnsupportedVersionError extends Error {
  readonly status = 400;
  constructor(requested: string) {
    super(`Unsupported Api-Version "${requested}". Supported: ${VERSIONS.join(", ")}`);
  }
}

export function resolveVersion(header: string | null, accountDefault: ApiVersion): ApiVersion {
  if (header === null) return accountDefault;
  if ((VERSIONS as readonly string[]).includes(header)) return header as ApiVersion;
  throw new UnsupportedVersionError(header);
}

export function renderShipment(shipment: Shipment, version: ApiVersion): Json {
  let body: Json = { ...shipment };
  // Apply downgrades newest first, stopping at the client's version.
  for (const change of [...CHANGES].reverse()) {
    if (change.introducedIn > version) body = change.downgradeShipment(body);
  }
  return body;
}
```

El gestor se escribe una sola vez, sobre el modelo más reciente, y la versión solo importa en el borde:

```typescript
interface Account {
  id: string;
  pinnedVersion: ApiVersion; // set when the account first called the API
}

declare function authenticate(request: Request): Promise<Account>;
declare function loadShipment(accountId: string, id: string): Promise<Shipment | undefined>;

export async function getShipment(request: Request, shipmentId: string): Promise<Response> {
  const account = await authenticate(request);
  let version: ApiVersion;
  try {
    version = resolveVersion(request.headers.get("api-version"), account.pinnedVersion);
  } catch (error) {
    if (error instanceof UnsupportedVersionError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }

  const shipment = await loadShipment(account.id, shipmentId);
  if (!shipment) return Response.json({ error: "Shipment not found" }, { status: 404 });

  const headers = new Headers({ "api-version": version, vary: "Api-Version" });
  if (version === "2024-03-01") {
    headers.set("deprecation", "@1796083200"); // RFC 9745 date: 2026-12-01
    headers.set("sunset", "Tue, 01 Jun 2027 00:00:00 GMT");
  }
  return Response.json(renderShipment(shipment, version), { headers });
}

// A label printer pinned to 2024-03-01 receives:
//   { "id": "shp_81", "status": "IN_TRANSIT", "weight": 12.5, "destinationCountry": "DE" }
// A client sending Api-Version: 2025-06-01 receives:
//   { "id": "shp_81", "status": "IN_LINEHAUL", "weight": { "value": 12.5, "unit": "KG" }, "destinationCountry": "DE" }
```

Cada `VersionChange` es pequeño, se puede probar de forma aislada y se documenta a sí mismo mediante `description`, que puede alimentar un registro de cambios. La respuesta repite la versión que de verdad se usó, para que los clientes y el personal de soporte puedan ver qué contrato se aplicó. El encabezado `Vary` les dice a las cachés que la misma URL produce cuerpos distintos según la versión.

## Cuándo usarlo

- La API tiene clientes externos o desplegados de forma independiente que no puedes actualizar al mismo paso.
- Esperas cambios incompatibles a lo largo de la vida de la API, lo que casi siempre es cierto para las APIs públicas.
- Los contratos o los acuerdos de nivel de servicio les prometen estabilidad a los clientes durante un periodo definido.
- Varias generaciones de clientes deben coexistir, como las aplicaciones móviles que las personas usuarias no actualizan.
- Necesitas una respuesta clara y auditable a «¿qué contrato recibió este cliente?»

## Cuándo no usarlo

- Cada cambio que tienes planificado se puede hacer de forma aditiva. Prefiere [Expandir y contraer](../expandir-y-contraer/) y clientes con [Lector tolerante](../lector-tolerante/) a acuñar versiones.
- El servidor y los clientes los despliega juntos un mismo equipo. Cambia ambos en una sola entrega.
- Como sustituto del diseño. Subir a `v2` cada trimestre porque el primer diseño se hizo con prisa reparte a los clientes entre muchas versiones y multiplica el coste de soporte.
- Llamadas internas de servicio a servicio donde los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) pueden decirte exactamente qué consumidores rompe un cambio, para que puedas corregirlos directamente.
- Para esconder cambios de comportamiento que los clientes de todos modos no notarían, como las correcciones de rendimiento. Las versiones son para los cambios de contrato.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes existentes siguen funcionando a través de los cambios incompatibles | Cada versión admitida es código que hay que probar, documentar y asegurar |
| Los cambios incompatibles pasan a ser eventos explícitos y planificados | Los clientes se rezagan y se acumulan en versiones antiguas sin una deprecación activa |
| La versión es un contrato claro y observable por petición | Las versiones en la ruta duplican el espacio de URLs; las versiones en encabezados se esconden de las cachés y de los logs |
| Las cadenas de transformadores mantienen baratas las versiones antiguas | Algunos cambios (capacidades eliminadas, entradas nuevas obligatorias) no se pueden transformar del todo |
| Habilita la deprecación con fechas y encabezados | Fomenta cambios incompatibles que un diseño aditivo podría haber evitado |

La tensión central está entre la libertad para cambiar y el coste de la coexistencia. El versionado compra la libertad de hacer cambios incompatibles, y cada versión que añades es una promesa que debes cumplir hasta el retiro. Los equipos que lo hacen bien tratan una versión nueva como el último recurso: hacen cambios aditivos por omisión, mantienen una política de compatibilidad escrita, implementan las versiones antiguas como transformaciones sobre una sola base de código y combinan el versionado con un proceso firme de [Deprecación de API](../deprecación-de-api/) para que las versiones antiguas de verdad desaparezcan.

## Notas de implementación

- **Expón solo las versiones mayores en las rutas.** Los niveles menor y de parche, en el sentido del [versionado semántico](https://en.wikipedia.org/wiki/Semantic_versioning), son compatibles por definición y no deberían exigir que los clientes cambien las URLs.
- **Escribe qué significa «incompatible».** Incluye los cambios de comportamiento: validación más estricta, campos nuevos obligatorios, predeterminados cambiados, códigos de error distintos y valores nuevos de enum para los clientes que se sabe que son estrictos.
- **Decide a propósito qué pasa con las peticiones sin versión.** Recházalas o fíjalas a una versión guardada por cliente. Servir en silencio la «más reciente» a los clientes sin versión es por donde se cuelan los cambios incompatibles.
- **Prueba cada versión admitida.** Ejecuta la suite de pruebas de contrato contra cada versión; las cadenas de transformadores lo hacen barato.
- **Versiona también los webhooks y los eventos.** Las cargas que se empujan a los clientes necesitan el mismo fijado, o un cambio en un webhook rompe integraciones que nunca llamaron a la API.
- **Rastrea el uso de las versiones.** Las métricas por versión y por cliente te dicen a quién contactar antes de un retiro, y cuándo es seguro borrar una versión.
- **La hipermedia ayuda con algunos cambios.** Si los clientes siguen enlaces en lugar de construir URLs, mover recursos no necesita una versión en absoluto; consulta [HATEOAS](../hateoas/).
- **Usa la versión en el prefijo del nombre del recurso.** Con el [Diseño orientado a recursos](../diseño-orientado-a-recursos/), `/v1/` va antes del nombre del recurso y no es parte de la identidad del recurso.

## Usos conocidos

- Las APIs de Google Cloud exponen las versiones mayores en la ruta (`v1`, `v2`) y usan canales como `v1beta1` para las superficies previas al lanzamiento, como lo describe la AIP-185.
- Las APIs REST de Azure exigen en cada petición un parámetro de consulta `api-version` con un valor de fecha.
- Stripe fija cada cuenta a una versión de la API con fecha, acepta un encabezado `Stripe-Version` para sobrescribirla e implementa las versiones antiguas como transformaciones hacia atrás.
- La API REST de GitHub usa versiones basadas en fechas que se seleccionan con el encabezado `X-GitHub-Api-Version`.
- Kubernetes sirve varias versiones de cada tipo de recurso (por ejemplo `v1beta1` y `v1`) y convierte entre ellas en el servidor.

## Patrones relacionados

- [Deprecación de API](../deprecación-de-api/): el proceso para anunciar y retirar las versiones antiguas; el versionado sin deprecación solo acumula.
- [Expandir y contraer](../expandir-y-contraer/): hace compatibles muchos cambios por pasos, evitando por completo una versión nueva.
- [Lector tolerante](../lector-tolerante/): los clientes que ignoran los campos desconocidos hacen seguros los cambios aditivos dentro de una versión.
- [Negociación de contenido](../negociación-de-contenido/): el mecanismo detrás del versionado en el tipo de medio.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): te dicen qué consumidores rompería un cambio, y a menudo muestran que una versión nueva no hace falta.
- [Adaptador](../adaptador/): cada transformador de versión es un adaptador entre contratos adyacentes.
- [Diseño orientado a recursos](../diseño-orientado-a-recursos/) y [HATEOAS](../hateoas/): diseños que reducen la frecuencia con la que necesitas una versión nueva.

## Referencias y lecturas adicionales

- Google, «AIP-185: API Versioning», API Improvement Proposals. <https://google.aip.dev/185>
- Google, «AIP-180: Backwards compatibility», API Improvement Proposals. <https://google.aip.dev/180>
- Microsoft, «Microsoft REST API Guidelines» (incluidas las guías de la API REST de Azure). <https://github.com/microsoft/api-guidelines>
- Brandur Leach, «APIs as infrastructure: future-proofing Stripe with versioning», blog de Stripe, 2017. <https://stripe.com/blog/api-versioning>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021. <https://www.manning.com/books/api-design-patterns>
- Erik Wilde, «The Sunset HTTP Header Field», RFC 8594, IETF, 2019. <https://www.rfc-editor.org/rfc/rfc8594>
- «The Deprecation HTTP Response Header Field», RFC 9745, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9745>
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, «Software versioning». <https://en.wikipedia.org/wiki/Software_versioning>
