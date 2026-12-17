---
title: Tokenización
slug: tokenización
category: security
kind: pattern
summary: Reemplaza un valor sensible, como un número de tarjeta, con un token sustituto sin significado, y guarda el valor real en una sola bóveda muy vigilada que solo pocos llamadores pueden consultar.
aliases:
  - Tokenización de datos
  - Bóveda de tokens
  - Tokenization
  - Data Tokenization
  - Token Vault
tags:
  - data-protection
  - pci-dss
  - privacy
  - compliance
related:
  - cifrado-de-sobre
  - gestión-de-secretos
  - principio-de-mínimo-privilegio
  - defensa-en-profundidad
  - pista-de-auditoría
  - mediación-completa
  - arquitectura-de-confianza-cero
---
# Tokenización

## Resumen

La tokenización cambia un valor sensible (un número de tarjeta, una identificación oficial, una cuenta bancaria) por un sustituto aleatorio llamado token. El token fluye por tus bases de datos, logs, colas y analítica mientras el valor real vive solo en una bóveda de tokens pequeña y muy protegida. Los sistemas que solo tienen tokens no tienen nada que valga la pena robar, lo que reduce tanto tu riesgo como el alcance de tu cumplimiento.

## También conocido como

Tokenización de datos (data tokenization), bóveda de tokens (token vault). No la confundas con la tokenización de los compiladores o del procesamiento de lenguaje natural (dividir texto en unidades léxicas), ni con los bearer tokens que se usan para autenticar, que el catálogo trata en [Token de acceso](../token-de-acceso/).

## Intención

Sacar los datos sensibles de tantos sistemas como sea posible reemplazándolos con un valor sin ningún significado aprovechable, mientras se mantiene un camino controlado y auditado de vuelta al original para los pocos procesos que de verdad lo necesitan.

## Problema

Imagina un negocio de suscripciones que cobra a sus clientes cada mes. La primera versión del código de facturación guardaba el [número de cuenta principal](https://en.wikipedia.org/wiki/Payment_card_number) (PAN) en la tabla `customers` para que el trabajo de renovación pudiera cobrarlo. Después, atención al cliente quiso ver la tarjeta registrada, así que el PAN se fue a la réplica de lectura de la herramienta de soporte. El data warehouse copiaba la tabla cada noche. Una sesión de depuración añadió los cuerpos de las solicitudes a los logs, y ahora también hay números de tarjeta en el índice de logs.

Cada uno de esos sistemas ahora está dentro del alcance del [Payment Card Industry Data Security Standard](https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard) (PCI DSS). Cada uno necesita segmentación de red, revisiones de acceso, cifrado en reposo, escaneos trimestrales y la atención de un auditor. Peor aún, una brecha en cualquiera de ellos (una credencial del warehouse filtrada, un bucket de logs mal configurado) expone tarjetas reales.

Cifrar la columna ayuda, pero poco. Cada servicio que lee la columna necesita la clave, así que la clave se esparce tanto como se esparcieron los datos, y un atacante que compromete uno de esos servicios obtiene ambas cosas.

## Contexto y fuerzas

- **La mayoría de los sistemas necesitan una referencia, no el valor.** La facturación necesita «la tarjeta del cliente 42», la analítica necesita «la misma tarjeta se usó dos veces», soporte necesita «Visa terminación 4242». Casi nada necesita el PAN completo.
- **El alcance del cumplimiento sigue a los datos.** Bajo PCI DSS, cualquier sistema que guarda, procesa o transmite datos de titulares de tarjetas, o que puede afectar su seguridad, está dentro del alcance. Menos sistemas que tocan PANs significan una auditoría más pequeña y barata.
- **Los formatos están incrustados.** Los esquemas heredados, las reglas de validación y los archivos de socios esperan un número de 16 dígitos. Cambiar cada columna a un blob opaco es caro.
- **Algunos procesos deben recuperar el original.** Cobrar una tarjeta, emitir un reembolso o atender una solicitud legal necesita el valor real.
- **Los joins y la deduplicación importan.** Quienes analizan datos quieren saber si dos pedidos usaron la misma tarjeta sin verla.
- **La bóveda se convierte en un blanco.** Concentrar todos los secretos en un lugar hace de ese lugar el sistema más valioso que operas.

## Solución

Pon un servicio de tokenización delante de una bóveda. Cuando entran datos sensibles a tu sistema, envíalos directo al servicio, que los guarda (cifrados) y devuelve un token. Todo lo que sigue guarda y pasa el token. Solo una lista corta de llamadores autorizados puede destokenizar, y cada destokenización queda registrada.

El token no tiene ninguna relación matemática con el original. Eso es lo que separa la tokenización del cifrado: un texto cifrado lo puede descifrar cualquiera que obtenga la clave, mientras que un token aleatorio solo se puede resolver preguntándole a la bóveda. Algunos productos usan [cifrado que preserva el formato](https://en.wikipedia.org/wiki/Format-preserving_encryption) para producir tokens sin una tabla de búsqueda («tokenización sin bóveda»); esos tokens en realidad son textos cifrados, y su seguridad descansa en la clave, así que trátalos con el cuidado que le darías a los datos cifrados.

Los participantes son:

- **Punto de captura**: el formulario, la terminal o el endpoint de API donde llega primero el valor sensible. Idealmente lo envía directo al servicio de tokenización (por ejemplo, el campo alojado de un proveedor de pagos), para que tus propios servidores nunca lo vean.
- **Servicio de tokenización**: emite tokens, hace cumplir quién puede destokenizar y registra cada solicitud en una [Pista de auditoría](../pista-de-auditoría/).
- **Bóveda**: el almacén que asocia tokens con originales cifrados, más un índice de huellas con clave para la deduplicación.
- **Consumidores de tokens**: todos los demás sistemas. Guardan y comparan tokens y nunca ven los originales.
- **Llamadores que destokenizan**: los pocos procesos (el conector de la pasarela de pagos, por ejemplo) con permiso explícito para resolver un token.

## Estructura

```mermaid
flowchart LR
    Browser[Checkout form] -- PAN --> TS[Tokenization service]
    TS -- encrypted PAN --> V[(Vault)]
    TS -- token --> Browser
    Browser -- token --> Orders[Order service]
    Orders -- token --> DB[(Orders DB)]
    Orders -- token --> WH[(Warehouse)]
    Billing[Billing job] -- token --> PG[Payment connector]
    PG -- detokenize token --> TS
    PG -- PAN --> Acquirer[Card network]
```

El número de tarjeta toma un camino corto: del navegador al servicio de tokenización y, más tarde, de la bóveda, a través del conector de pagos, a la red de tarjetas. El servicio de pedidos, su base de datos, el warehouse y el trabajo de facturación solo ven tokens. Solo el servicio de tokenización, la bóveda y el conector de pagos están dentro del entorno de datos de titulares de tarjetas; los demás pueden argumentarse fuera del alcance, sujeto a lo que acepte tu evaluador.

## Ejemplo

Este servicio de tokenización en TypeScript emite tokens aleatorios que preservan el formato y conservan los últimos cuatro dígitos para mostrarlos, cifra los originales con AES-256-GCM, deduplica con una huella con clave y restringe la destokenización por llamador.

```typescript
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";

export interface VaultRecord {
  token: string;
  fingerprint: string;   // HMAC of the PAN, for dedup and joins
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  createdAt: Date;
}

export interface VaultStore {
  findByFingerprint(fingerprint: string): Promise<VaultRecord | undefined>;
  findByToken(token: string): Promise<VaultRecord | undefined>;
  insert(record: VaultRecord): Promise<void>; // must fail on duplicate token
}

export interface AuditLog {
  record(event: { action: "tokenize" | "detokenize" | "denied"; caller: string; token: string; at: Date }): Promise<void>;
}

export class DetokenizeDeniedError extends Error {
  constructor(caller: string) {
    super(`Caller "${caller}" may not detokenize`);
    this.name = "DetokenizeDeniedError";
  }
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export class CardTokenizer {
  constructor(
    private readonly store: VaultStore,
    private readonly audit: AuditLog,
    private readonly dataKey: Buffer,        // 32 bytes, from a KMS, never from config files
    private readonly fingerprintKey: Buffer, // separate key for the HMAC index
    private readonly detokenizers: ReadonlySet<string>,
  ) {}

  async tokenize(pan: string, caller: string): Promise<string> {
    const digits = pan.replace(/[\s-]/g, "");
    if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) throw new Error("Not a valid card number");

    const fingerprint = createHmac("sha256", this.fingerprintKey).update(digits).digest("hex");
    const existing = await this.store.findByFingerprint(fingerprint);
    if (existing) return existing.token; // same card, same token

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
    const record: VaultRecord = {
      token: this.newToken(digits),
      fingerprint, ciphertext, iv, authTag: cipher.getAuthTag(), createdAt: new Date(),
    };
    await this.store.insert(record);
    await this.audit.record({ action: "tokenize", caller, token: record.token, at: new Date() });
    return record.token;
  }

  async detokenize(token: string, caller: string): Promise<string> {
    if (!this.detokenizers.has(caller)) {
      await this.audit.record({ action: "denied", caller, token, at: new Date() });
      throw new DetokenizeDeniedError(caller);
    }
    const record = await this.store.findByToken(token);
    if (!record) throw new Error("Unknown token");
    const decipher = createDecipheriv("aes-256-gcm", this.dataKey, record.iv);
    decipher.setAuthTag(record.authTag);
    const pan = Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8");
    await this.audit.record({ action: "detokenize", caller, token, at: new Date() });
    return pan;
  }

  // Same length, same last four, random middle, and deliberately Luhn-invalid
  // so a token can never be mistaken for (or charged as) a real card.
  private newToken(pan: string): string {
    for (;;) {
      const lastFour = pan.slice(-4);
      let middle = "";
      for (let i = 0; i < pan.length - 4; i++) middle += String(randomInt(10));
      const candidate = middle + lastFour;
      if (!luhnValid(candidate)) return candidate;
    }
  }
}
```

El token conserva los últimos cuatro dígitos porque los recibos y las pantallas de soporte los necesitan, y PCI DSS permite mostrarlos. Hacer que los tokens fallen la [verificación de Luhn](https://en.wikipedia.org/wiki/Luhn_algorithm) es una salvaguarda común para que, si un token se filtra a un campo de tarjeta, se rechace en lugar de cobrarse. Una bóveda de producción además reintentaría ante una colisión de tokens, que señala la restricción de unicidad del almacén.

Así es como lo usa el resto del sistema. El servicio de pedidos nunca tiene el número de tarjeta después de la primera llamada, y solo el conector de pagos está en la lista de destokenización.

```typescript
declare const tokenizer: CardTokenizer;
declare const orders: { save(order: { id: string; customerId: string; cardToken: string; amountCents: number }): Promise<void> };
declare const acquirer: { charge(pan: string, amountCents: number, reference: string): Promise<{ approved: boolean }> };

// Order service: receives the PAN once, keeps only the token.
async function placeOrder(customerId: string, pan: string, amountCents: number): Promise<string> {
  const cardToken = await tokenizer.tokenize(pan, "order-service");
  const id = crypto.randomUUID();
  await orders.save({ id, customerId, cardToken, amountCents });
  return id;
}

// Payment connector: the one place allowed to turn a token back into a PAN.
async function chargeOrder(orderId: string, cardToken: string, amountCents: number): Promise<boolean> {
  const pan = await tokenizer.detokenize(cardToken, "payment-connector");
  const { approved } = await acquirer.charge(pan, amountCents, orderId);
  return approved;
}

// Analytics: repeat-card detection works on tokens alone.
function repeatCards(rows: { cardToken: string }[]): Set<string> {
  const seen = new Set<string>();
  const repeats = new Set<string>();
  for (const { cardToken } of rows) (seen.has(cardToken) ? repeats : seen).add(cardToken);
  return repeats;
}

// Construction: three callers, one allowed to detokenize.
// new CardTokenizer(store, audit, dataKey, fingerprintKey, new Set(["payment-connector"]));
```

Todavía mejor que este diseño es no recibir nunca el PAN. La mayoría de los proveedores de pagos ofrecen campos alojados o bibliotecas del lado del cliente que envían la tarjeta directo del navegador al proveedor y le entregan un token a tu página. Entonces el proveedor opera la bóveda, y tus servidores quedan por completo fuera del camino de los datos de titulares de tarjetas.

## Cuándo usarlo

- Gestionas datos de tarjetas de pago y quieres reducir el alcance de PCI DSS a la menor cantidad posible de sistemas.
- Identificadores sensibles (números de la Seguridad Social, cuentas bancarias, números de expediente médico) necesitan guardarse, unirse y mostrarse en forma parcial en muchos sistemas, pero solo unos pocos necesitan el valor completo.
- Los datos deben fluir hacia la analítica, los entornos de prueba o procesadores de terceros que nunca deberían ver el original.
- Los esquemas existentes y los formatos de socios exigen valores que se parezcan al original, así que los tokens que preservan el formato evitan una migración costosa.
- Necesitas un solo punto de paso para auditar y revocar el acceso a una clase de datos sensibles.

## Cuándo no usarlo

- Solo un sistema toca los datos, y necesita el texto plano para la mayoría de sus operaciones. Cifrar el campo con una clave bien gestionada, como en el [Cifrado de sobre](../cifrado-de-sobre/), es más simple.
- Necesitas calcular sobre el valor mismo (consultas por rango de salarios, coincidencias difusas de nombres). Los tokens aleatorios destruyen esa estructura.
- Los datos son un secreto que usa tu propio software, como una clave de API o una contraseña de base de datos. Eso es [Gestión de secretos](../gestión-de-secretos/).
- Contraseñas. Guárdalas con [Hash de contraseñas con sal](../hash-de-contraseñas-con-sal/); nunca deberías poder recuperarlas.
- No puedes operar una bóveda bien defendida y de alta disponibilidad. Entonces un proveedor de tokenización externo es mejor opción que uno hecho en casa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La mayoría de los sistemas no tienen nada sensible, así que una brecha ahí solo expone tokens | La bóveda concentra el riesgo y debe ser el sistema mejor defendido que operas |
| Puede reducir mucho el alcance del cumplimiento y el coste de la auditoría | Cada destokenización añade una llamada de red y una dependencia de la disponibilidad de la bóveda |
| Los tokens que preservan el formato caben en los esquemas, validadores y archivos existentes | Preservar el formato filtra algo de información (longitud, últimos cuatro, a veces el prefijo del emisor) |
| La destokenización está centralizada, así que el acceso es fácil de auditar y revocar | Los tokens deterministas permiten joins, y con ellos el análisis de frecuencias |
| Los tokens se pueden acotar por comercio, por entorno o por socio | Dejar los tokens de un proveedor significa una exportación masiva coordinada |

La tensión central está entre reducir la exposición y mantener útiles los datos. Cada propiedad que preservas en el token (formato, últimos cuatro dígitos, determinismo para joins) lo hace más fácil de usar y le da a un atacante un poco más con qué trabajar. Decide por clase de datos qué propiedades necesitan de verdad los sistemas posteriores, deja el resto fuera del token, y gasta tu presupuesto defensivo en la bóveda y su camino de destokenización, porque ahí es adonde va a ir un atacante.

## Notas de implementación

- **Tokeniza en el borde.** Cuanto antes se convierta un valor en token, menos sistemas lo ven. Quita los campos sensibles de los logs de solicitudes antes de escribirlos.
- **Separa las claves por propósito.** Usa una clave para cifrar los originales y otra para el HMAC de las huellas, y guarda ambas en un servicio de gestión de claves o en un [módulo de seguridad de hardware](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM). Un SHA-256 simple de un número de tarjeta no es una huella segura: el espacio de PANs válidos es lo bastante pequeño para la fuerza bruta.
- **Elige el determinismo a propósito.** Los tokens deterministas (misma entrada, mismo token) admiten joins y deduplicación. Los tokens aleatorios por uso son más seguros cuando no se necesita un join. Algunos sistemas emiten ambos.
- **Acota con rigor la destokenización.** Autentica a los llamadores con algo más fuerte que un secreto compartido, como el [TLS mutuo](../tls-mutuo/), y verifica los permisos en cada solicitud ([Mediación completa](../mediación-completa/)).
- **Vigila las anomalías de destokenización.** Un llamador que resuelve miles de tokens que nunca había resuelto es una brecha en curso. Limita la tasa y alerta.
- **Planifica la disponibilidad.** Si el checkout depende de la bóveda, la bóveda necesita la misma redundancia que tu base de datos. Considera si la tokenización puede seguir mientras la destokenización está degradada.
- **Prueba con tokens, no con datos reales.** Copia los tokens de producción a staging y apunta staging a una bóveda de prueba que tenga tarjetas falsas, para que los entornos de prueba nunca contengan valores reales.

## Usos conocidos

- Los proveedores de pagos como Stripe, Braintree y Adyen devuelven tokens o IDs de método de pago para las tarjetas guardadas, así que los comercios nunca guardan PANs.
- Las redes de tarjetas emiten tokens de red mediante servicios como Visa Token Service y Mastercard Digital Enablement Service; las billeteras móviles como Apple Pay y Google Pay dependen de ellos.
- HashiCorp Vault Enterprise ofrece un motor de secretos Transform con modos de tokenización y de cifrado que preserva el formato.
- Google Cloud Sensitive Data Protection admite transformaciones de seudonimización, incluidos el cifrado que preserva el formato y el hash criptográfico, para quitar la identificación de conjuntos de datos.

## Patrones relacionados

- [Cifrado de sobre](../cifrado-de-sobre/): protege los datos donde se guardan; la tokenización, en cambio, los saca de la mayoría de los lugares. Una bóveda suele usar cifrado de sobre por dentro.
- [Gestión de secretos](../gestión-de-secretos/): guarda las claves de las que depende la bóveda; protege tus credenciales, mientras que la tokenización protege los datos de tus clientes.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): el razonamiento detrás de limitar la destokenización a pocos llamadores.
- [Defensa en profundidad](../defensa-en-profundidad/): la tokenización es una capa; la segmentación de red, el control de acceso y la monitorización alrededor de la bóveda son otras.
- [Pista de auditoría](../pista-de-auditoría/): cada destokenización debe dejar un registro.
- [Mediación completa](../mediación-completa/): verifica el permiso del llamador en cada llamada de destokenización, no una vez por sesión.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): trata a los llamadores de la bóveda como si no fueran de confianza hasta que cada solicitud se autentica y autoriza.

## Referencias y lecturas adicionales

- PCI Security Standards Council, *Information Supplement: PCI DSS Tokenization Guidelines*, 2011. <https://www.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf>
- PCI Security Standards Council, *Payment Card Industry Data Security Standard*, versión 4.0, 2022. <https://www.pcisecuritystandards.org/document_library/>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Methods for Format-Preserving Encryption*, NIST Special Publication 800-38G, National Institute of Standards and Technology, 2016.
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. Ver el capítulo sobre banca y contabilidad.
- Wikipedia, «Tokenization (data security)». <https://en.wikipedia.org/wiki/Tokenization_(data_security)>
- Wikipedia, «Format-preserving encryption». <https://en.wikipedia.org/wiki/Format-preserving_encryption>
- Wikipedia, «Payment Card Industry Data Security Standard». <https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard>
