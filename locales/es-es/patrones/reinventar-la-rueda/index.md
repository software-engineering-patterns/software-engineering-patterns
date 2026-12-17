---
title: Reinventar la rueda
slug: reinventar-la-rueda
category: anti-patterns
kind: anti-pattern
summary: Un equipo construye su propia versión de algo que ya existe en una forma madura y bien probada, y por lo general termina con una peor que debe mantener para siempre.
aliases:
  - Reinventar la rueda
  - Rueda cuadrada
  - Reinventing the Wheel
  - Reinvent the Wheel
  - Square Wheel
tags:
  - reuse
  - build-versus-buy
  - maintainability
  - dependencies
  - productivity
related:
  - no-inventado-aquí
  - efecto-de-plataforma-interna
  - martillo-de-oro
  - ancla-de-barco
  - infierno-de-dependencias
  - subdominio-genérico
  - spike
  - capa-anticorrupción
---
# Reinventar la rueda

## Resumen

Reinventar la rueda significa escribir tu propia implementación de un problema resuelto cuando ya hay una solución confiable disponible: en la biblioteca estándar del lenguaje, en la plataforma, en un paquete de código abierto maduro o en un producto comercial. La versión casera toma tiempo escribirla, no contempla casos límite que la establecida resolvió hace años y se vuelve código que tu equipo debe mantener, documentar y asegurar para siempre. A menudo la rueda reinventada además es cuadrada: rueda, más o menos, en los casos que probó su autor.

## También conocido como

Brown, Malveau, McCormick y Mowbray describen «Reinvent the Wheel» en *AntiPatterns* (1998) como un problema a nivel de arquitectura, donde los sistemas se diseñan desde cero de forma aislada en lugar de construirse sobre los existentes. «Rueda cuadrada» es el nombre informal para una reinvención que es peor que la original. La expresión en sí, [reinventar la rueda](https://en.wikipedia.org/wiki/Reinventing_the_wheel), es muy anterior al software.

## Síntomas

- **Módulos de utilidades llenos de problemas resueltos.** `utils/` contiene un analizador de fechas, una función de copia profunda, un constructor de cadenas de consulta, un separador de CSV, un generador de UUID y una expresión regular para correos, todos escritos en casa.
- **Bugs en la infraestructura, no en las funcionalidades.** El gestor de incidencias tiene tickets sobre zonas horarias, Unicode, redondeo o reglas de entrecomillado en código que no es parte del producto.
- **Código que refleja una biblioteca que podrías nombrar.** Lees el módulo y piensas «esto es una versión peor de una biblioteca muy conocida» o «la plataforma ya trae esto integrado».
- **Casos límite faltantes.** El analizador de CSV casero se rompe con comas dentro de comillas; el reintento casero no tiene jitter; la caché casera nunca desaloja nada.
- **Trabajo de «framework» que no termina.** Un equipo pasa sprints en una capa interna de logging, configuración o HTTP mientras el trabajo de funcionalidades espera.
- **Nadie revisó primero.** Cuando se pregunta «¿buscaste una solución existente?», la respuesta es «parecía más rápido escribirla».

## Causas

- **No saber lo que existe.** Los desarrolladores nuevos en un lenguaje o una plataforma no conocen la biblioteca estándar, así que escriben lo que ya está ahí. Esta es la causa más común y la más perdonable.
- **Parece fácil.** Analizar CSV, dar formato a dinero o comparar fechas parecen unas cuantas líneas. La dificultad está en la larga cola de casos, que son invisibles hasta que producción los encuentra.
- **Desconfianza en el código de otros.** La preocupación por la calidad, las licencias, la seguridad o el abandono puede ser legítima, pero cuando se vuelve un reflejo es [No inventado aquí](../no-inventado-aquí/), el sesgo organizacional que impulsa buena parte de la reinvención.
- **Aprendizaje y diversión.** Construir lo tuyo es educativo y satisfactorio. Es una buena razón para un proyecto personal y una mala razón para el código de producción.
- **Fricción al adoptar dependencias.** Si agregar un paquete requiere semanas de aprobación, los desarrolladores escriben lo suyo para evitar el proceso.
- **Desajuste con las herramientas existentes.** Una solución existente hace el 90 por ciento de lo que se necesita, y en lugar de adaptarla o envolverla, el equipo reconstruye el 100 por ciento.

## Consecuencias

- **Entrega más lenta.** El tiempo dedicado a la plomería genérica es tiempo que no se dedica a lo que hace diferente al producto. El diseño guiado por el dominio llama a este tipo de problema un [Subdominio genérico](../subdominio-genérico/): necesario, pero no donde está tu ventaja.
- **Más defectos.** Las bibliotecas maduras encarnan años de informes de bugs de miles de personas usuarias. Una implementación nueva empieza esa curva de aprendizaje desde cero.
- **Riesgo de seguridad.** La criptografía, la autenticación, la sanitización de la entrada y el análisis caseros son fuentes clásicas de vulnerabilidades.
- **Mantenimiento continuo.** Cada componente reinventado necesita pruebas, documentación, actualizaciones y alguien que lo entienda. Cuando esa persona se va, se vuelve un [Ancla de barco](../ancla-de-barco/) o un misterio.
- **Costo de incorporación.** Las personas recién contratadas ya conocen la herramienta estándar; tienen que aprender la tuya hecha a la medida.
- **Plataforma dentro de una plataforma.** Llevada lo bastante lejos, la reinvención reconstruye la plataforma anfitriona dentro de la aplicación: un lenguaje de consultas, un sistema de tipos o un motor de flujos de trabajo hechos en casa. Ese es el [Efecto de plataforma interna](../efecto-de-plataforma-interna/).

## Ejemplo

Aquí hay una parte de un `utils.ts` de un servicio de gestión de pedidos. Cada función se escribió porque «son solo unas cuantas líneas».

```typescript
// Deep copy an order before editing a draft.
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)); // Dates become strings, Maps become {}
}

// Build the query string for the carrier tracking API.
export function toQuery(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => k + "=" + v).join("&"); // no encoding
}

// Format money for invoices.
export function formatUsd(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return "$" + dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + rest; // wrong for negatives
}

// Generate order reference ids.
export function newId(): string {
  return Math.random().toString(36).slice(2, 10); // not unique enough, not random enough
}

// Parse a supplier price list upload.
export function parseCsv(text: string): string[][] {
  return text.split("\n").map((line) => line.split(",")); // breaks on quoted commas and CRLF
}

// Usage
const tracking = "https://carrier.example/track?" + toQuery({ ref: "A&B 42", zip: "97201" });
console.log(tracking); // ...ref=A&B 42&zip=97201 (the ampersand splits the parameter)
console.log(formatUsd(-1_050)); // "$-11.-50"
```

Cinco funciones, cinco bugs latentes. Una referencia de cliente que contiene `&` corrompe la URL de rastreo. Un reembolso de 10.50 dólares se imprime como `$-11.-50`. Ocho caracteres en base 36 de `Math.random` van a colisionar con suficiente volumen, y los valores son lo bastante predecibles como para que nadie deba confiar en que sean difíciles de adivinar. Un nombre de proveedor como `"Acme, Inc."` desplaza cada columna de la lista de precios. Cada una fue fácil de escribir; ninguna fue fácil de hacer bien.

## Solución refactorizada

Antes de escribir código genérico, búscalo en este orden: el lenguaje y la plataforma, la biblioteca estándar, las bibliotecas bien mantenidas y luego los servicios comerciales. Envuelve lo que adoptes detrás de una interfaz pequeña propia cuando quieras conservar la opción de cambiarlo después, muy parecido a una [Capa anticorrupción](../capa-anticorrupción/) a menor escala.

```typescript
import { parse } from "csv-parse/sync"; // a mature, widely used CSV parser

// Platform: structured cloning preserves Dates, Maps, Sets, and cycles.
export const cloneDraft = <T>(value: T): T => structuredClone(value);

// Platform: URL and URLSearchParams handle encoding.
export function trackingUrl(ref: string, zip: string): string {
  const url = new URL("https://carrier.example/track");
  url.search = new URLSearchParams({ ref, zip }).toString();
  return url.toString();
}

// Platform: Intl handles signs, grouping, and locales.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUsd = (cents: number): string => usd.format(cents / 100);

// Platform: a version 4 UUID from a cryptographically secure source.
export const newOrderId = (): string => crypto.randomUUID();

// Library: handles quoting, escaped quotes, CRLF, and headers.
export interface PriceRow { sku: string; supplier: string; priceCents: string }
export function parsePriceList(text: string): PriceRow[] {
  return parse(text, { columns: true, skip_empty_lines: true, trim: true }) as PriceRow[];
}

// Usage
console.log(trackingUrl("A&B 42", "97201")); // https://carrier.example/track?ref=A%26B+42&zip=97201
console.log(formatUsd(-1_050)); // "-$10.50"
console.log(parsePriceList('sku,supplier,priceCents\nKETTLE-2L,"Acme, Inc.",2499'));
```

El módulo se volvió más corto y más correcto, y el código que queda trata del negocio (un id de pedido, una fila de precios) en lugar de cadenas. Para la decisión en sí, ayudan unas cuantas preguntas:

1. **¿Esto es lo que nos diferencia?** Si los clientes te eligen por eso, construirlo puede estar justificado. Si no, cómpralo o tómalo prestado.
2. **¿Cuál es el costo total de propiedad?** Compara escribir y mantener lo tuyo contra adoptar, actualizar y auditar una dependencia. Cuenta los parches de seguridad, no solo las funcionalidades.
3. **¿Qué tan sano está el candidato?** Revisa la actividad de mantenimiento, la licencia, el historial de publicaciones y qué tan ampliamente se usa.
4. **¿Puedes envolverlo?** Un adaptador delgado mantiene la dependencia en el borde, así que reemplazarla después toca un solo archivo.
5. **¿Puedes probarlo rápido?** Un [Spike](../spike/) con tiempo acotado que compare dos bibliotecas por lo general cuesta menos que la primera semana de escribir lo tuyo.

La falla opuesta también es real. Agregar un paquete por cada función de tres líneas lleva al [Infierno de dependencias](../infierno-de-dependencias/), a superficies de ataque más grandes y al riesgo en la cadena de suministro. La meta es el criterio, no una regla de que nunca puedes escribir código que exista en otro lugar.

## Cuándo usarlo

Construir lo tuyo es una elección razonable y deliberada en algunas situaciones:

- **Es tu dominio central.** Una firma de trading que escribe su propio motor de emparejamiento o una empresa de bases de datos que escribe su propio motor de almacenamiento está construyendo el producto, no reinventando una rueda.
- **Las opciones existentes de verdad no encajan.** Las restricciones de rendimiento, de huella, de licencias o regulatorias descartan lo disponible, y lo verificaste en lugar de suponerlo.
- **La dependencia costaría más que el código.** Una función diminuta y estable quizá no justifique un paquete con sus propias dependencias transitivas, su ritmo de publicaciones y su exposición de seguridad.
- **Para aprender.** Escribir tu propio servidor HTTP, analizador o base de datos es una forma excelente de entender uno. Mantenlo fuera de producción a menos que se gane su lugar.
- **Cuando la rueda es obsoleta.** A veces la solución existente es vieja, está abandonada o se construyó para restricciones que ya no aplican, y un diseño nuevo es la decisión correcta. Sé honesto sobre si eso es cierto.

## Cuándo no usarlo

- **Para cualquier cosa sensible en seguridad.** La criptografía, la autenticación, el hash de contraseñas y la sanitización deberían venir de implementaciones bien revisadas.
- **Para estándares con muchos casos límite.** Las fechas y las zonas horarias, Unicode, CSV, las URL, las direcciones de correo y el formato de dinero parecen simples y no lo son.
- **Cuando la plataforma ya lo tiene.** Los entornos de ejecución modernos traen clonación, UUID, manejo de URL, internacionalización y fetch. Aprende primero la biblioteca estándar.
- **Cuando el equipo es pequeño o la fecha límite está cerca.** Cada componente reinventado compite con el trabajo del producto por las mismas personas.
- **Cuando la motivación es la desconfianza y no la evidencia.** Si nadie evaluó la opción existente, estás ante un caso de [No inventado aquí](../no-inventado-aquí/), no ante una decisión de construir o comprar.

## Patrones relacionados

- [No inventado aquí](../no-inventado-aquí/): el sesgo cultural que a menudo causa la reinvención; NIH es la actitud, reinventar la rueda es el acto resultante.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): la reinvención llevada al extremo, que reconstruye la plataforma anfitriona dentro de la aplicación.
- [Martillo de oro](../martillo-de-oro/): la imagen en espejo, que impone una herramienta familiar a cada problema en lugar de construir o elegir la correcta.
- [Ancla de barco](../ancla-de-barco/): un componente reinventado que ya no se usa pero que es demasiado costoso de quitar.
- [Infierno de dependencias](../infierno-de-dependencias/): el riesgo del otro lado, cuando la reutilización se lleva demasiado lejos.
- [Subdominio genérico](../subdominio-genérico/): el término del diseño guiado por el dominio para los problemas que se resuelven mejor con soluciones listas para usarse.
- [Capa anticorrupción](../capa-anticorrupción/): una forma de adoptar una solución externa sin dejar que su modelo se filtre en el tuyo.
- [Spike](../spike/): un experimento barato para evaluar las opciones existentes antes de decidir construir.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Describe Reinvent the Wheel entre los antipatrones de arquitectura.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Distingue el dominio central de los subdominios genéricos que conviene más comprar o tomar prestados.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; edición del 20.º aniversario, 2019. Sobre conocer tus herramientas y evitar el conocimiento duplicado.
- Joel Spolsky, «In Defense of Not-Invented-Here Syndrome», *Joel on Software*, 2001. Defiende construir lo que es central para tu negocio. <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- MDN Web Docs, «structuredClone() global function». <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
- MDN Web Docs, «Intl.NumberFormat». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Y. Shafranovich, «Common Format and MIME Type for Comma-Separated Values (CSV) Files», RFC 4180, IETF, 2005. Un recordatorio de cuántas reglas tiene un formato «simple». <https://www.rfc-editor.org/rfc/rfc4180>
- Wikipedia, «Reinventing the wheel». <https://en.wikipedia.org/wiki/Reinventing_the_wheel>
