---
title: Principio de robustez
slug: principio-de-robustez
category: principles
kind: principle
summary: Sé conservador en lo que envías y liberal en lo que aceptas, sabiendo exactamente dónde la tolerancia se vuelve un riesgo.
aliases:
  - Ley de Postel
  - Principio de Postel
  - Robustness Principle
  - Postel's Law
  - Postel's Principle
tags:
  - protocols
  - interoperability
  - api-design
  - integration
related:
  - lector-tolerante
  - falla-rápido
  - validación-de-entradas
  - analiza-no-valides
  - contratos-dirigidos-por-el-consumidor
  - versionado-de-api
  - capa-anticorrupción
  - principio-de-la-mínima-sorpresa
---
# Principio de robustez

## Resumen

El Principio de robustez, a menudo llamado Ley de Postel, aconseja que un sistema sea estricto con lo que produce y tolerante con lo que recibe. Se escribió para los protocolos de red, donde implementaciones construidas de forma independiente deben funcionar juntas a pesar de pequeñas malas lecturas de la especificación. Ayudó a que creciera la internet temprana, y décadas de experiencia también han mostrado su coste: una tolerancia que nunca termina deja que los errores se vuelvan permanentes. La mejor práctica de hoy conserva la primera mitad sin reservas y aplica la segunda mitad de forma deliberada.

## Enunciado

Jon Postel escribió en el RFC 761, la especificación de 1980 del Transmission Control Protocol (TCP):

> Las implementaciones de TCP deberían seguir un principio general de robustez: sé conservador en lo que haces, sé liberal en lo que aceptas de los demás.

El RFC 1122 (1989), los requisitos para los hosts de internet, lo reformuló como «sé liberal en lo que aceptas y conservador en lo que envías» y añadió que el software debería escribirse para lidiar con cada error concebible, suponiendo a la vez que la red está llena de entidades malévolas que envían paquetes diseñados para tener el peor efecto posible.

## Origen

[Jon Postel](https://en.wikipedia.org/wiki/Jon_Postel) editó muchas de las primeras especificaciones de los protocolos de internet. En esa época, las especificaciones eran cortas, estaban escritas en inglés y las implementaban equipos distintos en máquinas muy distintas. Las ambigüedades eran inevitables. Si cada implementación rechazaba cualquier cosa un poco inusual, dos implementaciones correctas en espíritu podían negarse a hablar entre sí. La tolerancia dejaba que la red funcionara mientras maduraban las especificaciones.

El principio se extendió mucho más allá de TCP: al correo electrónico, a HTTP y sobre todo a los navegadores web, que, como es bien sabido, renderizan HTML roto en lugar de rechazarlo. Ese último ejemplo también se volvió la prueba principal en contra del principio. Como los navegadores aceptaban marcado mal formado, los autores lo producían, y cada navegador nuevo tenía que reproducir la gestión de errores del dominante. La especificación de HTML5 terminó estandarizando exactamente cómo analizar documentos rotos, convirtiendo años de tolerancia accidental en miles de líneas de comportamiento obligatorio.

Eric Allman, el autor de sendmail, volvió sobre el principio en «The Robustness Principle Reconsidered» (*ACM Queue*, 2011), y describió cómo la aceptación liberal había hecho del correo electrónico algo interoperable y a la vez un dolor de cabeza de seguridad. En 2023, el Internet Architecture Board publicó el RFC 9413, «Maintaining Robust Protocols», de Martin Thomson y David Schinazi. Sostiene que tolerar las desviaciones deja que se acumulen hasta volverse requisitos de facto, y que quienes mantienen los protocolos deberían mantener activamente las especificaciones y las implementaciones, corrigiendo las desviaciones en lugar de absorberlas.

## Explicación

Las dos mitades del principio tienen perfiles de riesgo muy distintos.

**Sé conservador en lo que envías.** Esta mitad no genera controversia. Emite exactamente lo que dicen la especificación o el contrato: mensajes bien formados, codificaciones canónicas, ningún campo opcional que otras partes puedan malinterpretar, ninguna extensión no documentada. Cada par, incluido el más estricto, puede gestionar tu salida.

**Sé liberal en lo que aceptas.** En esta mitad entra el juicio. Parte de la tolerancia es claramente buena: ignorar los campos desconocidos de una carga útil JSON para que quien envía pueda añadir funcionalidades sin romperte, aceptar tanto `true` como `"true"` de un socio al que no puedes corregir, o tratar los nombres de los encabezados sin distinguir mayúsculas, como dice la especificación. Esta es la idea detrás del patrón [Lector tolerante](../lector-tolerante/).

Otra tolerancia es peligrosa:

- **Adivinar con entradas ambiguas.** Si un importe llega como `"1,234"`, ¿es mil doscientos treinta y cuatro o uno coma dos tres cuatro? Adivinar crea una corrupción de datos silenciosa.
- **Indulgencia relevante para la seguridad.** Cuando dos componentes analizan la misma entrada de forma distinta, los atacantes explotan la diferencia. El HTTP request smuggling explota desacuerdos entre proxies y servidores sobre la longitud de los mensajes; muchos ataques de inyección explotan analizadores indulgentes.
- **Afianzar errores.** Si tu servicio acepta en silencio las marcas de tiempo mal formadas de un socio, el socio nunca se entera. Un año después, una docena de socios envía marcas de tiempo mal formadas, y tu «tolerancia» ahora es una parte no documentada del protocolo.

La lectura moderna, siguiendo el RFC 9413, es: sé tolerante con las cosas que el contrato permite explícitamente que varíen (extensiones, campos desconocidos, orden), sé estricto con las cosas que afectan el significado y haz visible cada desviación tolerada para que pueda corregirse en el origen.

## Ejemplo

Un servicio de gestión de pedidos recibe webhooks de pedidos de varios canales de venta. Algunos canales envían cargas útiles ligeramente distintas. Aquí hay un analizador que aplica el principio con juicio.

```typescript
interface Order {
  readonly orderId: string;
  readonly currency: "USD" | "EUR" | "GBP";
  readonly totalCents: number;
  readonly placedAt: Date;
}

type ParseResult =
  | { ok: true; order: Order; deviations: string[] }
  | { ok: false; errors: string[] };

const CURRENCIES = new Set(["USD", "EUR", "GBP"]);

export function parseOrderWebhook(raw: unknown): ParseResult {
  const errors: string[] = [];
  const deviations: string[] = [];

  if (typeof raw !== "object" || raw === null) return { ok: false, errors: ["payload is not an object"] };
  const body = raw as Record<string, unknown>;
  // Liberal: unknown fields are ignored, so senders can add new ones safely.

  const orderId = body.order_id;
  if (typeof orderId !== "string" || orderId.trim() === "") errors.push("order_id must be a non-empty string");

  // Liberal where meaning is unambiguous: currency case and whitespace.
  let currency = body.currency;
  if (typeof currency === "string" && currency !== currency.trim().toUpperCase()) {
    deviations.push(`currency "${currency}" normalized`);
    currency = currency.trim().toUpperCase();
  }
  if (typeof currency !== "string" || !CURRENCIES.has(currency)) errors.push(`unsupported currency: ${String(body.currency)}`);

  // Strict where meaning is ambiguous: amounts must be integer cents, never "12,50" or 12.5.
  const total = body.total_cents;
  if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) {
    errors.push(`total_cents must be a non-negative integer, got ${JSON.stringify(total)}`);
  }

  // Strict: timestamps must carry an explicit offset; a bare local time is a guess.
  const placedAtRaw = body.placed_at;
  const hasOffset = typeof placedAtRaw === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(placedAtRaw);
  const placedAt = hasOffset ? new Date(placedAtRaw) : new Date(Number.NaN);
  if (Number.isNaN(placedAt.getTime())) errors.push("placed_at must be an ISO 8601 timestamp with offset");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    order: { orderId: orderId as string, currency: currency as Order["currency"], totalCents: total as number, placedAt },
    deviations,
  };
}

// Conservative in what we send: one canonical shape, always.
export function serializeOrderEvent(order: Order): string {
  return JSON.stringify({
    order_id: order.orderId,
    currency: order.currency,
    total_cents: order.totalCents,
    placed_at: order.placedAt.toISOString(),
  });
}

// Usage in the webhook handler.
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

export function handleWebhook(channel: string, raw: unknown): { status: number; body: unknown } {
  const result = parseOrderWebhook(raw);
  if (!result.ok) {
    return { status: 422, body: { errors: result.errors } }; // tell the sender exactly what is wrong
  }
  for (const d of result.deviations) {
    metrics.increment("webhook.deviation", { channel, kind: d.split(" ")[0] ?? "unknown" });
  }
  return { status: 202, body: { accepted: result.order.orderId } };
}
```

El analizador ignora los campos desconocidos y normaliza las mayúsculas de la moneda, porque ninguna de las dos cosas cambia el significado del pedido. Rechaza los importes ambiguos y las marcas de tiempo sin desfase, porque adivinar arriesgaría cobrar el importe equivocado o reservar el día equivocado. Notifica cada desviación tolerada como una métrica por canal, para que el equipo de integración pueda pedirle al canal que corrija sus cargas útiles. Y serializa los eventos de salida en una sola forma canónica.

## Cuándo usarlo

- Al interoperar con muchas implementaciones independientes que no controlas, como protocolos públicos, integraciones con socios y formatos de archivo.
- Al consumir API que evolucionan, donde ignorar los campos desconocidos permite que los proveedores añadan funcionalidades sin publicaciones coordinadas.
- Al producir salida de cualquier tipo: ser conservador en lo que envías casi siempre es lo correcto.
- Al leer datos que capturan las personas usuarias, donde las variaciones pequeñas y no ambiguas (espacios alrededor, mayúsculas en los códigos) son comunes.
- En las migraciones donde los formatos antiguo y nuevo deben convivir por un tiempo.

## Cuándo no usarlo

- En el análisis sensible para la seguridad: tokens de autenticación, firmas, delimitación de solicitudes y cualquier cosa donde dos analizadores podrían no estar de acuerdo.
- Con valores ambiguos cuya interpretación cambia el significado: dinero, fechas, unidades, identificadores.
- En los servicios internos de la misma organización, donde corregir a quien envía es más barato que tolerarlo para siempre. Prefiere [Falla rápido](../falla-rápido/) y los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/).
- En los protocolos y formatos nuevos, donde ser estricto desde el primer día evita que se formen malos hábitos.
- Cuando nadie verá las desviaciones. La tolerancia silenciosa sin informes es como los errores se vuelven estándares.

## Cómo aplicar el principio

1. **Separa los puntos de extensión del significado.** Decide de antemano qué partes de un mensaje pueden variar (campos desconocidos, secciones opcionales, orden) y cuáles deben ser exactas (tipos, unidades, campos obligatorios).
2. **Analiza en la frontera hacia tipos estrictos.** Acepta con soltura en el borde y luego convierte a un tipo interno preciso, como en [Analiza, no valides](../analiza-no-valides/). El código detrás de la frontera nunca ve la forma suelta.
3. **Normaliza, no adivines.** Quitar espacios es normalizar. Elegir una zona horaria para una marca de tiempo sin desfase es adivinar.
4. **Haz observable la tolerancia.** Registra o cuenta cada desviación aceptada junto con su origen, y revisa los números.
5. **Empuja las correcciones hacia el origen.** Usa los números para que quienes envían corrijan su salida, y luego endurece el analizador. El RFC 9413 llama a esto mantenimiento activo.
6. **Emite salida canónica** y pruébala contra un validador o un esquema estricto.

## Mal uso y límites

El principio es fácil de malinterpretar como «acepta cualquier cosa». Esa lectura crea sistemas donde cada error de cada emisor se vuelve un requisito permanente para cada receptor. Los navegadores pasaron años haciendo ingeniería inversa de la recuperación de errores de los demás justamente por esta razón.

También choca con la seguridad. Cuando un componente indulgente está delante de uno estricto, o dos componentes indulgentes interpretan la entrada de forma distinta, los atacantes pueden fabricar mensajes que cada componente lee de manera diferente. Un análisis estricto, único y bien especificado es un control de seguridad, y por eso la [Validación de entradas](../validación-de-entradas/) favorece las listas de permitidos por encima de la tolerancia.

Por último, la tolerancia les oculta los fallos a las personas que podrían corregirlas. Un emisor cuyos mensajes mal formados se aceptan en silencio no tiene ninguna razón para cambiar. Combina cualquier tolerancia con una retroalimentación visible.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Interopera con implementaciones imperfectas | Deja que los errores se propaguen y se vuelvan estándares de facto |
| Permite que quienes envían evolucionen sin romper a quienes reciben | El análisis indulgente crea vulnerabilidades de seguridad |
| Suaviza las migraciones y las integraciones con socios | Empuja el coste de los errores ajenos hacia cada receptor |
| La salida conservadora funciona con los pares más estrictos | Les oculta los defectos a las personas que podrían corregirlos |
| Mejora la disponibilidad cuando las entradas vienen un poco mal | Adivinar con entradas ambiguas causa corrupción silenciosa |

La tensión central está entre la interoperabilidad a corto plazo y la salud a largo plazo. La aceptación liberal hace que la integración de hoy funcione, y cada desviación tolerada hace que el protocolo sea un poco más difícil de implementar correctamente mañana. Resuélvela siendo liberal solo donde el contrato invita a la variación, estricto donde está en juego el significado y ruidoso con cada desviación que aceptas.

## Patrones relacionados

- [Lector tolerante](../lector-tolerante/): el patrón concreto de integración para la mitad «liberal», que lee solo lo que necesita e ignora el resto.
- [Falla rápido](../falla-rápido/): el instinto opuesto, rechazar la entrada mala pronto y en voz alta; úsalo para los campos con significado y los contratos internos.
- [Validación de entradas](../validación-de-entradas/): la práctica de seguridad que limita hasta qué punto puede ser liberal la aceptación.
- [Analiza, no valides](../analiza-no-valides/): convierte la entrada suelta en tipos estrictos en la frontera.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): permiten que los proveedores sepan exactamente de qué dependen los consumidores, lo que reduce la necesidad de adivinar.
- [Versionado de API](../versionado-de-api/): gestiona los cambios incompatibles de forma explícita en lugar de depender de la tolerancia.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera de traducción donde corresponde la tolerancia hacia un modelo externo desordenado.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): adivinar con entradas ambiguas es una fuente común de resultados sorprendentes.

## Referencias y lecturas adicionales

- Jon Postel (editor), RFC 761, «DoD Standard Transmission Control Protocol», 1980, sección 2.10. <https://www.rfc-editor.org/rfc/rfc761>
- R. Braden (editor), RFC 1122, «Requirements for Internet Hosts: Communication Layers», 1989, sección 1.2.2. <https://www.rfc-editor.org/rfc/rfc1122>
- Martin Thomson y David Schinazi, RFC 9413, «Maintaining Robust Protocols», 2023. <https://www.rfc-editor.org/rfc/rfc9413>
- Eric Allman, «The Robustness Principle Reconsidered», *ACM Queue*, volumen 9, número 6, 2011.
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- WHATWG, «HTML Living Standard», sección 13.2, «Parsing HTML documents». <https://html.spec.whatwg.org/multipage/parsing.html>
- Wikipedia, «Robustness principle». <https://en.wikipedia.org/wiki/Robustness_principle>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
