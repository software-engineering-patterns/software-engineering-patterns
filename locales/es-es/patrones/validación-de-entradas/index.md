---
title: Validación de entradas
slug: validación-de-entradas
category: security
kind: pattern
summary: Verifica cada dato que cruza una frontera de confianza contra una descripción estricta y positiva de lo que está permitido, y rechaza todo lo demás antes de que tu código actúe sobre él.
aliases:
  - Validación con lista permitida
  - Validación de datos
  - Input Validation
  - Allowlist Validation
  - Data Validation
tags:
  - injection
  - owasp
  - trust-boundary
  - robustness
related:
  - analiza-no-valides
  - codificación-de-salidas
  - consulta-parametrizada
  - defensa-en-profundidad
  - valores-predeterminados-a-prueba-de-fallos
  - mediación-completa
  - objeto-de-valor
  - canal-de-mensajes-inválidos
---
# Validación de entradas

## Resumen

La validación de entradas verifica los datos en el punto donde entran a tu sistema (una solicitud HTTP, un mensaje de una cola, una carga de archivo, un webhook) contra una descripción precisa de lo que es aceptable: tipo, longitud, rango, formato y valores permitidos. Todo lo que no coincida se rechaza antes de que lo vea la lógica de negocio. Es un filtro temprano y barato que elimina clases enteras de bugs y ataques, pero no reemplaza la codificación de salidas ni la parametrización de consultas.

## También conocido como

Validación con lista permitida (allowlist validation; los textos más antiguos dicen «whitelist validation»), validación de datos (data validation), validación positiva.

## Intención

Asegurar que solo entren al sistema datos bien formados y semánticamente plausibles, para que el código posterior pueda confiar en su forma y los atacantes tengan el menor margen posible para colar valores inesperados.

## Problema

Imagina la API de pedidos de una tienda en línea. El endpoint acepta JSON con un SKU, una cantidad, un país de envío, un código de cupón y una nota de regalo opcional. La primera implementación lee `req.body` y pasa los campos tal cual.

En un mes empiezan a pasar cosas raras. Alguien envía una cantidad de `-3`, y el total del pedido pasa a ser negativo, lo que emite un reembolso a una tarjeta a la que nunca se le cobró. Alguien envía una cantidad de `"10"` como cadena, y el servicio de inventario concatena en lugar de sumar. Una nota de regalo de 4 MB llena una columna de la base de datos y hace lentísimo el generador de albaranes. Una solicitud con `"isStaff": true` en el cuerpo resulta copiarse directo al registro del pedido, lo que da un descuento de personal; esto es una [vulnerabilidad de asignación masiva](https://en.wikipedia.org/wiki/Mass_assignment_vulnerability). Un código de cupón con una comilla simple rompe una cadena SQL construida a mano.

Cada bug vive en un lugar distinto, y cada corrección es un `if` disperso en lo profundo del código de negocio. Nadie puede decir qué acepta realmente la API, porque la respuesta es «lo que llegue a sobrevivir».

## Contexto y fuerzas

- **Cada frontera es una superficie de ataque.** Las solicitudes, los headers, las cookies, las query strings, los archivos, los mensajes y las respuestas de APIs de terceros pueden traer datos hostiles o mal formados.
- **El código de negocio quiere confiar en sus entradas.** Verificar tipos y rangos en cada función hace ruidoso el código y aun así se escapan casos.
- **Las listas permitidas son estrictas; las listas negadas tienen fugas.** Listar lo permitido es preciso. Listar lo prohibido siempre olvida una codificación, una variante de Unicode o un ataque nuevo.
- **Las personas usuarias cometen errores honestos.** La validación debe rechazar los datos malos con mensajes con los que un cliente legítimo pueda actuar.
- **La validez depende del significado, no solo de la sintaxis.** Una cantidad de 999 es un entero válido y un pedido sospechoso. Una fecha de entrega en el pasado se analiza bien y no tiene sentido.
- **Los datos se usan en muchos contextos de salida.** Una cadena que es segura en SQL no necesariamente lo es en HTML o en un comando de shell, así que la validación por sí sola no puede garantizar la seguridad más adelante.

## Solución

Define, para cada entrada, una especificación positiva de lo que está permitido, y hazla cumplir en la frontera de confianza antes de que los datos lleguen a la lógica de negocio. Rechaza lo que no cumpla; no intentes repararlo.

La validación ocurre en dos capas:

- **La validación sintáctica** verifica la forma: el tipo correcto, los límites de longitud, los conjuntos de caracteres, un formato como una fecha ISO 8601, y la pertenencia a un conjunto fijo (códigos de país, códigos de moneda).
- **La validación semántica** verifica el significado en contexto: la cantidad está entre 1 y el límite por pedido, la fecha de inicio precede a la de fin, el cupón existe y no ha expirado, el pedido referido pertenece a quien llama.

Los participantes son:

- **Frontera de confianza**: el lugar donde entran datos de una fuente menos fiable, como un gestor HTTP, un consumidor de mensajes o un importador de archivos.
- **Esquema**: la descripción declarativa y positiva de la entrada aceptable, incluidos los límites y los valores permitidos.
- **Validador**: aplica el esquema, reúne todas las violaciones y devuelve un valor tipado y fiable o un rechazo estructurado.
- **Lógica de negocio**: recibe solo el valor validado y nunca toca la entrada cruda.

Idealmente, el validador no solo dice sí o no, sino que devuelve un valor nuevo con un tipo más preciso. Esa idea tiene su propia entrada, [Analiza, no valides](../analiza-no-valides/): validar decide si la entrada es aceptable, y analizarla le entrega a quien llama la prueba de que se verificó.

La validación reduce el riesgo, pero no es la defensa principal contra la [inyección](https://en.wikipedia.org/wiki/Code_injection). Un apellido legítimo como O'Brien contiene una comilla, y una reseña de producto legítima puede contener corchetes angulares. Mantén los datos seguros donde se usan: [Consulta parametrizada](../consulta-parametrizada/) para las bases de datos y [Codificación de salidas](../codificación-de-salidas/) para HTML y otros intérpretes.

## Estructura

```mermaid
flowchart LR
    Client -- raw JSON --> Handler[HTTP handler]
    Handler --> Size{Size and content type OK?}
    Size -- no --> Reject[400 or 413 with problem details]
    Size -- yes --> Syntax{Matches schema?}
    Syntax -- no --> Reject
    Syntax -- yes --> Semantic{Makes sense in context?}
    Semantic -- no --> Reject422[422 with field errors]
    Semantic -- yes --> Domain[Business logic with typed value]
```

Las verificaciones baratas se ejecutan primero: el tamaño de la solicitud y el tipo de contenido, antes de siquiera analizar el cuerpo. Después, el esquema verifica la estructura y descarta o rechaza los campos desconocidos. Las verificaciones semánticas que necesitan una consulta a la base de datos se ejecutan al final, sobre datos que ya se sabe que están bien formados. La lógica de negocio recibe un objeto tipado y nunca el cuerpo crudo.

## Ejemplo

Este ejemplo en TypeScript valida la solicitud de pedido del problema sin ninguna biblioteca, para que veas la mecánica. En un código real probablemente usarías una biblioteca de esquemas, pero la forma es la misma.

```typescript
type Issue = { path: string; message: string };
type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

const COUNTRIES = new Set(["US", "CA", "GB", "DE", "FR", "JP", "AU"]);

export interface OrderRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly shipToCountry: string;
  readonly couponCode?: string;
  readonly giftNote?: string;
}

const ALLOWED_KEYS = new Set(["sku", "quantity", "shipToCountry", "couponCode", "giftNote"]);

export function validateOrderRequest(input: unknown): Result<OrderRequest> {
  const issues: Issue[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [{ path: "", message: "Expected a JSON object" }] };
  }
  const body = input as Record<string, unknown>;

  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) issues.push({ path: key, message: "Unknown field" });
  }

  const { sku, quantity, shipToCountry, couponCode, giftNote } = body;

  if (typeof sku !== "string" || !/^[A-Z0-9]{3,12}(-[A-Z0-9]{1,6})?$/.test(sku)) {
    issues.push({ path: "sku", message: "Must be an uppercase SKU like KETTLE-01" });
  }
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    issues.push({ path: "quantity", message: "Must be a whole number from 1 to 50" });
  }
  if (typeof shipToCountry !== "string" || !COUNTRIES.has(shipToCountry)) {
    issues.push({ path: "shipToCountry", message: "Unsupported country code" });
  }
  if (couponCode !== undefined && (typeof couponCode !== "string" || !/^[A-Z0-9]{4,16}$/.test(couponCode))) {
    issues.push({ path: "couponCode", message: "Must be 4 to 16 letters or digits" });
  }
  if (giftNote !== undefined) {
    if (typeof giftNote !== "string") {
      issues.push({ path: "giftNote", message: "Must be text" });
    } else {
      const normalized = giftNote.normalize("NFC");
      // Allow letters, marks, numbers, punctuation, symbols, spaces, and newlines; no control characters.
      if (normalized.length > 280 || !/^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n]*$/u.test(normalized)) {
        issues.push({ path: "giftNote", message: "At most 280 printable characters" });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      sku: sku as string,
      quantity: quantity as number,
      shipToCountry: shipToCountry as string,
      ...(couponCode !== undefined && { couponCode: couponCode as string }),
      ...(giftNote !== undefined && { giftNote: (giftNote as string).normalize("NFC") }),
    },
  };
}
```

Las verificaciones semánticas necesitan el catálogo y la tabla de cupones, así que se ejecutan después de la pasada sintáctica, sobre un valor que ya se sabe que está bien formado:

```typescript
interface Catalog { find(sku: string): Promise<{ sku: string; maxPerOrder: number; shipsTo: string[] } | undefined> }
interface Coupons { find(code: string): Promise<{ code: string; expiresAt: Date } | undefined> }

async function checkSemantics(order: OrderRequest, catalog: Catalog, coupons: Coupons, now = new Date()): Promise<Issue[]> {
  const issues: Issue[] = [];
  const product = await catalog.find(order.sku);
  if (!product) issues.push({ path: "sku", message: "No such product" });
  else {
    if (order.quantity > product.maxPerOrder) issues.push({ path: "quantity", message: `Limit is ${product.maxPerOrder} per order` });
    if (!product.shipsTo.includes(order.shipToCountry)) issues.push({ path: "shipToCountry", message: "Product does not ship there" });
  }
  if (order.couponCode) {
    const coupon = await coupons.find(order.couponCode);
    if (!coupon || coupon.expiresAt <= now) issues.push({ path: "couponCode", message: "Coupon is invalid or expired" });
  }
  return issues;
}

// At the boundary: the handler is the only code that sees the raw body.
async function handleCreateOrder(rawBody: string, deps: { catalog: Catalog; coupons: Coupons; place(o: OrderRequest): Promise<string> }) {
  if (rawBody.length > 16_384) return { status: 413, body: { title: "Request body too large" } };

  let json: unknown;
  try { json = JSON.parse(rawBody); } catch { return { status: 400, body: { title: "Malformed JSON" } }; }

  const parsed = validateOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { title: "Invalid order", issues: parsed.issues } };

  const semantic = await checkSemantics(parsed.value, deps.catalog, deps.coupons);
  if (semantic.length > 0) return { status: 422, body: { title: "Order cannot be placed", issues: semantic } };

  const orderId = await deps.place(parsed.value); // typed, checked, no extra fields
  return { status: 201, body: { orderId } };
}
```

Fíjate en lo que el validador no hace. No le quita las comillas al código de cupón ni los corchetes angulares a la nota de regalo para volverlos «seguros». El patrón del cupón excluye las comillas porque los códigos de cupón reales nunca las tienen, lo cual es una regla de negocio. La nota de regalo puede contener `<3`, y está bien: el generador de albaranes la va a codificar para HTML, y la capa de base de datos la va a ligar como parámetro.

## Cuándo usarlo

- En cada frontera de confianza: APIs públicas, gestores de formularios, consumidores de mensajes, importadores de archivos y CSV, receptores de webhooks y herramientas de línea de comandos que leen archivos de las personas usuarias.
- En las respuestas de servicios de terceros, que pueden cambiar de forma o estar comprometidos.
- Cuando los valores alimentan operaciones sensibles: dinero, cantidades, rutas de archivos, redirecciones e identificadores usados en búsquedas de autorización.
- Cuando el conjunto de valores válidos es conocido y pequeño (enums, códigos de país, monedas). Entonces una lista permitida es fácil y hermética a la vez.
- Cuando quieres mensajes de error claros y consistentes para los clientes legítimos y un contrato documentado para la API.

## Cuándo no usarlo

- Como tu única defensa contra la inyección SQL, el cross-site scripting o la inyección de comandos. Usa [Consulta parametrizada](../consulta-parametrizada/) y [Codificación de salidas](../codificación-de-salidas/) en el punto de uso.
- Para «sanear» texto libre quitando o escapando caracteres a la entrada. Vas a corromper datos legítimos y aun así se te van a escapar contextos que no anticipaste.
- En lo profundo del dominio, sobre valores que ya pasaron una frontera y llevan un tipo validado. Repetir las mismas verificaciones en todas partes es ruido; usa un [Objeto de valor](../objeto-de-valor/) o un tipo analizado.
- Con reglas demasiado estrictas sobre datos humanos. Rechazar nombres con apóstrofos, guiones o escrituras no latinas, o correos con signos de más, convierte la validación en un bug.
- Como una lista negada de patrones malos conocidos. Los atacantes van a encontrar la codificación que no listaste.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Rechaza los datos mal formados y hostiles antes de que lleguen a la lógica de negocio | Las reglas pueden alejarse de las reglas de negocio reales si no se mantienen cerca de ellas |
| Le da a la API un contrato explícito y documentado | Las reglas demasiado estrictas rechazan a personas usuarias legítimas |
| Reduce la superficie de ataque para la inyección, los desbordamientos y la asignación masiva | Da una falsa sensación de seguridad si se trata como la única defensa |
| El código posterior es más simple porque puede confiar en formas y rangos | Las verificaciones semánticas pueden necesitar consultas a la base de datos, lo que añade latencia |
| Los errores claros ayudan a los clientes honestos a corregir sus solicitudes | La validación duplicada en el cliente y el servidor puede no coincidir |

La tensión central está entre la rigidez y la tolerancia. Un validador estricto bloquea más ataques y más bugs, y también a más personas legítimas con nombres, direcciones y escrituras poco comunes. Un validador tolerante deja entrar más del mundo real y más basura. Resuélvela siendo estricto con la estructura (tipos, longitudes, enums, campos desconocidos) y cuidadoso con el texto libre, donde limitas la longitud y los caracteres de control pero dejas en paz el contenido, confiando en defensas específicas del contexto donde se usa el texto.

## Notas de implementación

- **Valida en el servidor.** Las verificaciones del lado del cliente mejoran la experiencia de usuario y no protegen nada, porque un atacante puede saltarse el cliente por completo.
- **Limita el tamaño primero.** Pon un tope a los cuerpos de las solicitudes, al tamaño de los headers, a la longitud de los arrays y a la profundidad de anidamiento antes de analizar, o una carga enorme se convierte en un ataque de denegación de servicio.
- **Rechaza los campos desconocidos** o descártalos de forma explícita. Ligar los cuerpos crudos de las solicitudes a objetos de dominio es como ocurre la asignación masiva; la OWASP Mass Assignment Cheat Sheet lo trata.
- **Normaliza antes de verificar.** Aplica la [normalización de Unicode](https://en.wikipedia.org/wiki/Unicode_equivalence) (NFC o NFKC) y decodifica el percent-encoding exactamente una vez, y después valida. Verificar antes de decodificar es un rodeo clásico.
- **Cuidado con las expresiones regulares.** Ánclalas con `^` y `$`, y evita los cuantificadores anidados que permiten la [denegación de servicio por expresiones regulares](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service) (ReDoS).
- **Valida las cargas de archivos por su contenido, no por su nombre.** Verifica el tamaño, detecta el tipo real, genera tus propios nombres de archivo y guarda las cargas fuera de la raíz web.
- **Usa una biblioteca de esquemas en los sistemas reales.** Los validadores de JSON Schema como Ajv, o las bibliotecas pensadas primero para TypeScript como Zod, te dan esquemas declarativos, tipos derivados de ellos y informes de errores consistentes.
- **Envía los mensajes malos a un lugar visible.** En los sistemas de mensajería, envía los mensajes inválidos a un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) en lugar de descartarlos o tumbar al consumidor.
- **Falla en modo cerrado.** Si un validador lanza una excepción inesperada, rechaza la entrada; ver [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/).

## Usos conocidos

- OpenAPI y JSON Schema describen los cuerpos de las solicitudes de forma declarativa, y muchos gateways de API y frameworks validan las solicitudes contra ellos automáticamente.
- Ajv valida JSON Schema en JavaScript; Zod, Valibot y bibliotecas parecidas hacen lo mismo con inferencia de tipos de TypeScript.
- Jakarta Bean Validation (antes JSR 380) añade validación basada en anotaciones a los objetos de Java; la validación de modelos de ASP.NET Core hace lo mismo para .NET.
- Los strong parameters de Ruby on Rails exigen que los controladores permitan los atributos de forma explícita, una contramedida directa contra la asignación masiva.
- CWE-20, «Improper Input Validation», ha aparecido repetidamente en la lista anual CWE Top 25 Most Dangerous Software Weaknesses de MITRE.

## Patrones relacionados

- [Analiza, no valides](../analiza-no-valides/): convierte la validación en un análisis que devuelve un tipo más preciso, para que la verificación no se pueda olvidar después.
- [Codificación de salidas](../codificación-de-salidas/): la defensa complementaria a la salida; la validación estrecha la entrada, la codificación la neutraliza para cada contexto de salida.
- [Consulta parametrizada](../consulta-parametrizada/): la defensa real contra la inyección SQL, a la que la validación solo apoya.
- [Objeto de valor](../objeto-de-valor/): lleva los datos validados por el dominio para que las verificaciones ocurran una vez, al construirlo.
- [Defensa en profundidad](../defensa-en-profundidad/): la validación es una capa entre varias, nunca la única.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): rechaza en caso de duda, incluso cuando falla el validador mismo.
- [Mediación completa](../mediación-completa/): cada camino de entrada, incluidas las colas internas y las herramientas de administración, merece las mismas verificaciones.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): donde los sistemas de mensajería ponen las entradas que fallan la validación.

## Referencias y lecturas adicionales

- OWASP Cheat Sheet Series, «Input Validation Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, «Mass Assignment Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html>
- OWASP, «A03:2021 Injection», OWASP Top 10. <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, «CWE-20: Improper Input Validation», Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/20.html>
- Michael Howard y David LeBlanc, *Writing Secure Code*, 2.ª edición, Microsoft Press, 2003. Capítulo 10, «All Input Is Evil!».
- Gary McGraw, *Software Security: Building Security In*, Addison-Wesley, 2006.
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, «Data validation». <https://en.wikipedia.org/wiki/Data_validation>
