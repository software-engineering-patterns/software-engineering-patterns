---
title: Detalles del problema
slug: detalles-del-problema
category: api-design
kind: pattern
summary: Informa de los errores de una API HTTP en una sola forma JSON estándar y legible por máquinas, con una URI de tipo, un título, un estado, un detalle y campos de extensión opcionales.
aliases:
  - JSON de problema
  - Errores RFC 9457
  - Informe de error
  - Problem Details
  - Problem JSON
  - RFC 9457 errors
  - Error Report
tags:
  - http
  - rest
  - error-handling
  - interoperability
related:
  - tipo-resultado
  - ocultamiento-de-errores
  - validación-de-entradas
  - falla-rápido
  - negociación-de-contenido
  - solicitud-por-lotes
  - solicitud-condicional
  - versionado-de-api
---
# Detalles del problema

## Resumen

Detalles del problema (Problem Details) es un formato estándar, definido en el RFC 9457, para el cuerpo de una respuesta de error HTTP. Cada error es un objeto JSON (o XML) con una URI `type` que identifica el tipo de problema, un `title` corto, el código `status`, un `detail` legible por personas, un `instance` que identifica esta ocurrencia y cualquier miembro de extensión que defina el tipo de problema. Los clientes obtienen un solo analizador para todos los errores y pueden ramificar según `type` en lugar de raspar cadenas de mensajes.

## También conocido como

Problem JSON (por el tipo de medio `application/problem+json`), errores RFC 7807 (el RFC anterior, que el RFC 9457 dejó obsoleto) y Error Report en *Patterns for API Design*.

## Intención

Darles a las APIs HTTP una sola forma de error documentada y legible por máquinas, para que los clientes puedan reaccionar a problemas específicos de forma programática, las personas puedan entenderlos y cada servicio de una organización deje de inventar su propio sobre de error.

## Problema

Una plataforma de pagos creció hasta tener una docena de servicios. Un equipo móvil que integra el checkout recopila los cuerpos de error que ve:

```text
{"error": "card_declined"}
{"errors": [{"code": 1042, "msg": "Invalid amount"}]}
{"success": false, "message": "Customer not found"}
<html><body><h1>502 Bad Gateway</h1></body></html>
"Something went wrong"
```

Cada servicio eligió su propia forma. El cliente contiene cinco analizadores de errores, y dos de ellos comparan con el texto de mensajes en inglés, lo que se rompió el mes pasado cuando alguien corrigió una errata. Los errores de validación no se pueden asignar a los campos del formulario porque solo un servicio dice qué campo falló. Soporte no puede correlacionar la captura de pantalla de un error de una persona usuaria con una línea del log porque nada en el cuerpo identifica la ocurrencia. Cuando un gateway que está delante de todo devuelve su propia página de error en HTML, la aplicación falla al intentar analizarla como JSON.

El código de estado por sí solo no basta. «403 Forbidden» puede significar «tu plan no incluye esta funcionalidad», «tu cuenta está suspendida» o «esta tarjeta pertenece a otro cliente», y el cliente debería hacer algo distinto en cada caso.

## Contexto y fuerzas

- **Los códigos de estado son gruesos.** Hay unas cuantas docenas de ellos y miles de problemas distintos.
- **Los clientes necesitan identificadores estables.** Comparar con texto legible por personas se rompe cada vez que cambia la redacción o el idioma.
- **Las personas necesitan explicaciones.** Quienes depuran una integración quieren una oración legible y un enlace a la documentación.
- **Algunos problemas llevan datos.** Un fallo de validación debe decir qué campos fallaron; un error por falta de crédito puede incluir el saldo.
- **Los errores no deben filtrar detalles internos.** Los stack traces, el SQL y los nombres de host en los cuerpos de error son un riesgo de seguridad.
- **Muchos equipos, una plataforma.** Sin un estándar compartido, cada equipo inventa un sobre ligeramente distinto.
- **Los intermediarios también generan errores.** Los gateways, los balanceadores de carga y los frameworks producen sus propias respuestas de error.

## Solución

Devuelve cada error con el tipo de medio `application/problem+json` y un cuerpo construido con estos miembros estándar:

- **`type`**: una referencia URI que identifica el tipo de problema, como `https://api.example.com/problems/insufficient-funds`. Este es el identificador estable y legible por máquinas sobre el que ramifican los clientes. Idealmente se resuelve a documentación. Cuando está ausente, su valor predeterminado es `about:blank`, que significa «nada más específico que el código de estado».
- **`title`**: un resumen corto y legible por personas del tipo de problema. No debería cambiar de una ocurrencia a otra.
- **`status`**: el código de estado HTTP, repetido por comodidad cuando el cuerpo se registra o se reenvía sin sus encabezados.
- **`detail`**: una explicación legible por personas de esta ocurrencia específica. Los clientes no deberían analizarla.
- **`instance`**: una referencia URI que identifica esta ocurrencia, útil para soporte y para correlacionar con los logs.

Un **tipo de problema** puede definir **miembros de extensión**: campos extra con un significado documentado, como `balance` y `accounts` para un problema de falta de crédito, o un array `errors` de fallos de validación a nivel de campo. Los clientes deben ignorar las extensiones que no reconocen, así que puedes añadirlas sin romperle nada a nadie.

Los participantes son:

- **Registro de tipos de problema**: la lista documentada de URIs `type` que tu API puede devolver, con sus títulos, códigos de estado y extensiones. La IANA también mantiene un registro de tipos de problema comunes según el RFC 9457.
- **Errores de dominio**: excepciones o valores de resultado en el servicio que llevan un tipo de problema y los detalles de la ocurrencia.
- **Mapeador de errores**: un solo lugar, típicamente un middleware, que convierte los errores de dominio y las excepciones inesperadas en respuestas de problema, y nada más.
- **Gestor de errores del cliente**: analiza cualquier cuerpo `application/problem+json` y despacha según `type`.

## Estructura

```mermaid
flowchart LR
    H[Route handler] -->|throws| E{Error mapper}
    E -->|known ApiProblem| P1[problem+json: specific type, extensions]
    E -->|validation failure| P2[problem+json: validation type, errors array]
    E -->|unexpected error| P3[problem+json: about:blank 500, instance id only]
    E --> L[(Log with instance id and stack trace)]
    P1 --> C[Client: switch on type]
    P2 --> C
    P3 --> C
```

Los gestores de rutas nunca escriben ellos mismos los cuerpos de error. Lanzan (o devuelven) un problema tipado, y el mapeador de errores lo serializa. Los problemas conocidos conservan su tipo específico y sus extensiones. Las excepciones inesperadas se convierten en un `500` genérico sin detalles internos en el cuerpo, mientras que el stack trace completo va al log bajo el mismo identificador `instance` que ve el cliente. El cliente tiene un solo analizador y un `switch` sobre `type`.

## Ejemplo

El servicio de checkout define sus tipos de problema una sola vez, los lanza desde el código de dominio y mapea todo en una sola función de middleware.

```typescript
export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const PROBLEM_BASE = "https://api.example.com/problems";

export class ApiProblem extends Error {
  constructor(
    public readonly type: string,
    public readonly title: string,
    public readonly status: number,
    public readonly detail?: string,
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
  }
}

export class InsufficientFunds extends ApiProblem {
  constructor(balanceCents: number, requiredCents: number, accountUri: string) {
    super(
      `${PROBLEM_BASE}/insufficient-funds`,
      "Insufficient funds",
      403,
      `Balance is ${balanceCents} cents; this payment needs ${requiredCents} cents.`,
      { balanceCents, requiredCents, accounts: [accountUri] },
    );
  }
}

export interface FieldError {
  pointer: string; // JSON Pointer into the request body, for example "/amount"
  detail: string;
}

export class ValidationFailed extends ApiProblem {
  constructor(errors: FieldError[]) {
    super(`${PROBLEM_BASE}/validation-failed`, "Request body is invalid", 422,
      `${errors.length} field(s) failed validation.`, { errors });
  }
}

export function toProblemResponse(error: unknown, log: (entry: object) => void): Response {
  const instance = `urn:uuid:${crypto.randomUUID()}`;
  let body: ProblemDocument;

  if (error instanceof ApiProblem) {
    body = {
      ...error.extensions,
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.detail,
      instance,
    };
    log({ level: "info", instance, type: error.type });
  } else {
    // Never leak internals: the stack trace goes to the log, not the client.
    body = { type: "about:blank", title: "Internal Server Error", status: 500, instance };
    log({ level: "error", instance, error: error instanceof Error ? error.stack : String(error) });
  }

  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { "content-type": "application/problem+json" },
  });
}
```

Un gestor de ruta lanza problemas de dominio y deja que el mapeador haga el resto.

```typescript
interface PaymentRequest { amountCents: number; currency: string; accountId: string }

interface Ledger { balanceOf(accountId: string): Promise<number> }

function validate(input: Partial<PaymentRequest>): PaymentRequest {
  const errors: FieldError[] = [];
  if (!Number.isInteger(input.amountCents) || (input.amountCents ?? 0) <= 0) {
    errors.push({ pointer: "/amountCents", detail: "Must be a positive integer." });
  }
  if (!/^[A-Z]{3}$/.test(input.currency ?? "")) {
    errors.push({ pointer: "/currency", detail: "Must be an ISO 4217 code such as USD." });
  }
  if (!input.accountId) errors.push({ pointer: "/accountId", detail: "Required." });
  if (errors.length > 0) throw new ValidationFailed(errors);
  return input as PaymentRequest;
}

export async function createPayment(request: Request, ledger: Ledger): Promise<Response> {
  try {
    const payment = validate((await request.json()) as Partial<PaymentRequest>);
    const balance = await ledger.balanceOf(payment.accountId);
    if (balance < payment.amountCents) {
      throw new InsufficientFunds(balance, payment.amountCents, `/accounts/${payment.accountId}`);
    }
    // ... charge and persist
    return Response.json({ status: "accepted" }, { status: 201 });
  } catch (error) {
    return toProblemResponse(error, (entry) => console.log(JSON.stringify(entry)));
  }
}
```

El cliente tiene exactamente un camino de error. Comprueba el tipo de medio, así que una página HTML de un proxy que se comporta mal se trata como un fallo genérico en lugar de romper un analizador de JSON.

```typescript
async function readProblem(response: Response): Promise<ProblemDocument> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith("application/problem+json")) {
    return (await response.json()) as ProblemDocument;
  }
  return { type: "about:blank", title: response.statusText || "Error", status: response.status };
}

async function pay(payment: PaymentRequest, showFieldErrors: (errors: FieldError[]) => void): Promise<string> {
  const response = await fetch("https://api.example.com/v1/payments", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, application/problem+json" },
    body: JSON.stringify(payment),
  });
  if (response.ok) return "Payment accepted";

  const problem = await readProblem(response);
  switch (problem.type) {
    case `${PROBLEM_BASE}/validation-failed`:
      showFieldErrors(problem.errors as FieldError[]);
      return "Please fix the highlighted fields";
    case `${PROBLEM_BASE}/insufficient-funds`:
      return `Top up your account: ${problem.detail}`;
    default:
      return `Payment failed (reference ${problem.instance ?? "none"})`;
  }
}
```

El valor `instance` que se le muestra a la persona usuaria permite que soporte encuentre la línea exacta del log. La extensión de validación `errors` usa JSON Pointers, el enfoque que el propio RFC 9457 ilustra para informar de varios problemas de validación en una sola respuesta.

## Cuándo usarlo

- Estás construyendo una API HTTP, sobre todo una que consumen equipos o empresas que no controlas.
- Varios servicios o equipos exponen APIs y quieres una sola forma de error en todas ellas.
- Los clientes necesitan reaccionar de forma distinta a errores distintos que comparten un código de estado.
- Los fallos de validación deben asignarse a campos de entrada específicos en una interfaz.
- Soporte y operaciones necesitan correlacionar un error visible para el cliente con los logs del servidor.

## Cuándo no usarlo

- Tu API no es HTTP. gRPC tiene su propio modelo `google.rpc.Status` con detalles tipados, descrito en la AIP-193 de Google; usa el mecanismo nativo del protocolo.
- Ya tienes un formato de error documentado y ampliamente adoptado (por ejemplo, un estándar de plataforma publicado) y cambiarlo rompería a muchos clientes. Considera en su lugar ofrecer los detalles del problema mediante la [Negociación de contenido](../negociación-de-contenido/) o en una nueva versión de la API (consulta [Versionado de API](../versionado-de-api/)).
- El «error» es un resultado de negocio normal que el cliente espera, como «no hay vuelos que coincidan». Devuélvelo como una respuesta exitosa con un resultado vacío, no como un problema.
- Dentro de un solo proceso. Usa excepciones o un [Tipo resultado](../tipo-resultado/) en el código y conviértelos en detalles del problema solo en la frontera HTTP.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un solo analizador para cada error de cada servicio | Requiere disciplina: cada servicio y cada gateway deben cumplir |
| Las URIs `type` estables reemplazan la comparación frágil de cadenas | Los tipos de problema son contrato de la API y necesitan documentación y versionado |
| Las extensiones llevan datos estructurados sin romper a los clientes | Es fácil abusar de `detail` para datos que los clientes después van a analizar |
| Tipo de medio estándar que admiten muchos frameworks | Los equipos discuten sobre la granularidad: demasiados tipos o muy pocos |
| `instance` enlaza los errores del cliente con los logs del servidor | Los gateways y los proxies todavía pueden devolver errores que no cumplen |

La tensión central está entre la expresividad y la estabilidad. Cada tipo de problema que defines es una promesa: los clientes van a ramificar con él, así que no puedes renombrarlo ni quitarlo a la ligera. Define muy pocos tipos y los clientes vuelven a analizar `detail`; define demasiados y el registro se convierte en ruido. Busca un tipo por cada cosa distinta que un cliente puede hacer ante el problema. Si dos errores llevan a la misma reacción del cliente, pueden compartir un tipo y diferir en `detail`.

## Notas de implementación

- **Mapea los errores en un solo lugar.** Un middleware o un filtro de excepciones convierte los errores de dominio en problemas. Los gestores no deberían construir a mano el JSON de error.
- **No filtres.** Nunca pongas stack traces, SQL, nombres de host internos ni secretos en `detail` o en las extensiones. Regístralos en el log bajo el identificador `instance`; esto es lo opuesto al [Ocultamiento de errores](../ocultamiento-de-errores/), que se traga la información por completo.
- **Haz resolubles las URIs `type`.** Una página en la URI del tipo que describa el problema, sus extensiones y qué hacer ayuda a cada integrador. El RFC 9457 permite URIs que no se resuelven, pero la documentación es mejor.
- **Usa `about:blank` con moderación.** Es lo correcto para los fallos genéricos que no necesitan más que el código de estado, como un `500` inesperado.
- **Mantén `status` consistente con la línea de estado HTTP.** Una discrepancia confunde a los clientes y a la monitorización.
- **Úsalo también para los errores por elemento.** En una respuesta de [Solicitud por lotes](../solicitud-por-lotes/), cada elemento fallido puede llevar un objeto de problema.
- **Configura los bordes.** Los gateways de API, los balanceadores de carga y los frameworks deberían configurarse para emitir detalles del problema en los errores que generan, como `404`, `413` y `429`.
- **Valida pronto.** La [Validación de entradas](../validación-de-entradas/) y [Falla rápido](../falla-rápido/) en la frontera producen problemas de validación claros antes de que el código más profundo falle de forma oscura.
- **Prueba el contrato.** Incluye las respuestas de error en las pruebas de contrato y en tu descripción OpenAPI, no solo el camino feliz.

## Usos conocidos

- ASP.NET Core tiene soporte integrado para `ProblemDetails` y puede generar automáticamente respuestas de problema para los errores de la API.
- Spring Framework 6 introdujo `ProblemDetail` y `ErrorResponse` para los cuerpos de error al estilo del RFC 7807 en Spring MVC y WebFlux.
- Las guías de APIs RESTful de Zalando exigen problem JSON para las respuestas de error.
- La IANA mantiene el registro HTTP Problem Types que estableció el RFC 9457.

## Patrones relacionados

- [Tipo resultado](../tipo-resultado/): la forma dentro del proceso de modelar los fallos; conviértelos en detalles del problema en la frontera HTTP.
- [Ocultamiento de errores](../ocultamiento-de-errores/): el antipatrón de tragarse la información de los errores; los detalles del problema exponen la información correcta al público correcto.
- [Validación de entradas](../validación-de-entradas/): la fuente principal de los problemas de validación `422`.
- [Falla rápido](../falla-rápido/): rechaza pronto las peticiones malas con un problema preciso.
- [Negociación de contenido](../negociación-de-contenido/): permite que los clientes pidan `application/problem+json` o `application/problem+xml`.
- [Solicitud por lotes](../solicitud-por-lotes/): usa objetos de problema para los fallos por elemento.
- [Solicitud condicional](../solicitud-condicional/): las respuestas `412` y `428` se benefician de un cuerpo de problema que explique cómo recuperarse.
- [Versionado de API](../versionado-de-api/): adoptar los detalles del problema en una API existente es un cambio de contrato que hay que desplegar de forma deliberada.

## Referencias y lecturas adicionales

- M. Nottingham, E. Wilde y S. Dalal, RFC 9457, «Problem Details for HTTP APIs», IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- M. Nottingham y E. Wilde, RFC 7807, «Problem Details for HTTP APIs», IETF, 2016. La especificación original, que el RFC 9457 dejó obsoleta. <https://www.rfc-editor.org/rfc/rfc7807>
- IANA, registro «HTTP Problem Types». <https://www.iana.org/assignments/http-problem-types>
- Google, «AIP-193: Errors», API Improvement Proposals. El modelo de errores de las APIs de Google, un enfoque alternativo. <https://google.aip.dev/193>
- Microsoft, «Handle errors in ASP.NET Core APIs», documentación de ASP.NET Core. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api>
- Spring, «Error Responses», documentación de referencia de Spring Framework. <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html>
- Zalando, «RESTful API and Event Guidelines». <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Describe el patrón Error Report. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Wikipedia, «List of HTTP status codes». <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
