---
title: Codificación rígida
slug: codificación-rígida
category: anti-patterns
kind: anti-pattern
summary: Los valores que deberían variar según el entorno, el cliente o el tiempo, como URL, credenciales, límites y reglas de negocio, se escriben directamente en el código fuente, así que cambiarlos requiere un cambio de código y un nuevo despliegue.
aliases:
  - Hardcoding
  - Valores codificados de forma rígida
  - Hard Coding
  - Hard-Coded Values
tags:
  - configuration
  - maintainability
  - security
  - deployment
  - secrets
related:
  - número-mágico
  - reemplazar-literal-mágico
  - configuración-externalizada
  - aplicación-de-doce-factores
  - gestión-de-secretos
  - interruptor-de-funcionalidades
  - efecto-de-plataforma-interna
  - inyección-de-dependencias
---
# Codificación rígida

## Resumen

La [codificación rígida](https://en.wikipedia.org/wiki/Hard_coding) consiste en incrustar en el código fuente datos que pertenecen fuera de él: hosts de bases de datos, endpoints de API, credenciales, rutas de archivos, tiempos de espera, tasas de impuestos, reglas específicas de un cliente. El programa funciona en el único escenario que tenía en mente su autor y en ningún otro. Cada cambio a un valor se convierte en un cambio de código, una revisión, una compilación y un despliegue, y en el peor caso, un secreto codificado de forma rígida, se filtra a cualquiera que pueda leer el repositorio.

## También conocido como

Hardcoding, valores codificados de forma rígida o valores «horneados» en el código. El extremo opuesto, mover la lógica misma a la configuración hasta que la configuración se convierte en un lenguaje de programación, a veces se llama [softcoding](https://en.wikipedia.org/wiki/Softcoding).

## Síntomas

- **Valores específicos del entorno en el código.** `https://api.staging.example.com`, `localhost:5432`, `/home/deploy/uploads` o el nombre de una cola de producción aparecen en un archivo fuente.
- **Credenciales en el repositorio.** Las claves de API, las contraseñas de bases de datos o los secretos de firma son literales de cadena, quizá «temporalmente». MITRE lo lista como CWE-798, «Use of Hard-coded Credentials».
- **Ramas según la identidad.** `if (tenantId === "acme-corp")`, `if (user.email.endsWith("@ourcompany.com"))` o `if (region === "EU")` dispersos por la lógica de negocio.
- **Números de negocio en las condicionales.** Las tasas de impuestos, los porcentajes de comisión, los límites y los umbrales aparecen como literales a mitad de los métodos. Cuando el número no tiene nombre, esto se solapa con el olor de [Número mágico](../número-mágico/).
- **Nuevos despliegues para cambios que no son de código.** Cambiar un tiempo de espera, una dirección de remitente o un descuento necesita un pull request y una publicación.
- **Compilaciones distintas por entorno.** El equipo mantiene ramas u opciones de compilación para staging y producción porque los valores están compilados dentro.
- **Fechas en el código.** `if (new Date() < new Date("2026-12-31"))` para una promoción, que alguien debe acordarse de quitar.

## Causas

- **Es la forma más rápida de hacer que funcione.** Durante el desarrollo hay un solo entorno y un solo cliente, así que el literal es lo más simple que funciona.
- **Valores «temporales» que se quedan.** Una clave o una URL de relleno pensada para una demo sobrevive hasta producción porque nada obliga a quitarla.
- **Ningún mecanismo de configuración.** Si la base de código no tiene una forma establecida de leer la configuración, cada desarrollador inventa una o se la salta.
- **Propiedad poco clara de los valores.** Nadie decidió si el umbral de envío gratis le pertenece a ingeniería o a marketing, así que vive donde los ingenieros lo pueden editar.
- **Casos especiales para clientes importantes.** Una regla única para un cliente grande se añade bajo la presión de una fecha límite, y después una segunda, y una tercera.
- **No entender qué varía.** El autor no anticipó que el valor sería distinto entre entornos, inquilinos o con el tiempo.

## Consecuencias

- **Incidentes de seguridad.** Los secretos enviados al control de versiones se extienden a cada clon, bifurcación, copia de seguridad y log de CI, y permanecen en el historial de versiones después de borrarse. Rotarlos significa un cambio de código.
- **Fricción en el despliegue.** Un solo artefacto no se puede promover de staging a producción si cada entorno necesita literales distintos. Esto rompe [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/).
- **Respuesta lenta al cambio.** Un cambio de tasa regulatoria o un incidente que necesita un tiempo de espera más corto espera al tren de publicaciones.
- **Reglas de negocio ocultas.** Las ramas específicas de un cliente son invisibles para las personas dueñas del producto y el personal de soporte, que no las pueden ver ni cambiar.
- **Dificultad para probar.** El código que busca una URL, una ruta o un reloj fijos es difícil de ejecutar de forma aislada; las pruebas terminan llamando a servicios reales o dependiendo de la fecha actual.
- **Duplicación.** El mismo literal termina en varios archivos; cambiarlo significa encontrar cada copia, el problema de la [Cirugía de escopeta](../cirugía-de-escopeta/).

## Ejemplo

Un servicio de notificaciones para una tienda en línea envía correos de pedidos a través de un proveedor de correo y aplica unas cuantas reglas de negocio.

```typescript
export class OrderNotifier {
  async sendShippedEmail(order: { id: string; tenantId: string; email: string; totalCents: number }) {
    // Customer-specific rule added for a big client.
    if (order.tenantId === "acme-corp") return; // Acme sends its own emails

    const body = {
      from: "orders@shop.example.com",
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      // Holiday promotion, remove after New Year.
      text: new Date() < new Date("2027-01-01")
        ? "Use code HOLIDAY10 for 10% off your next order."
        : "Thanks for shopping with us.",
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch("https://api.mailprovider.example/v3/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer EXAMPLE-SECRET-API-KEY-DO-NOT-COMMIT",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Usage
await new OrderNotifier().sendShippedEmail({ id: "SO-10442", tenantId: "beta-shop", email: "kim@example.org", totalCents: 8_499 });
```

Cuenta los valores que van a necesitar cambiar: la dirección del remitente (por inquilino, con el tiempo), la URL del proveedor (distinta en staging, donde no quieres que se envíen correos reales), la clave de API de producción (ahora en el clon de cada desarrollador y en el historial de versiones), el número de reintentos y el tiempo de espera (que se ajustan durante un incidente), el texto de la promoción y su fecha de fin (de marketing) y la excepción de Acme (de la gestión de cuentas). Cada uno requiere un ingeniero, una revisión y un despliegue. Probar la clase envía correos reales a menos que alguien parchee `fetch` de forma global.

## Solución refactorizada

Separa lo que varía de lo que no, y pon cada tipo de valor donde sus dueños lo puedan cambiar de forma segura:

- **La configuración del entorno** (URL, tiempos de espera, número de reintentos) viene del entorno al arrancar, como se describe en las entradas [Aplicación de doce factores](../aplicación-de-doce-factores/) y [Configuración externalizada](../configuración-externalizada/). Analízala y valídala una vez, y falla rápido si está mal.
- **Los secretos** vienen de un almacén de secretos o de variables de entorno inyectadas, nunca del código fuente; ver [Gestión de secretos](../gestión-de-secretos/).
- **Los datos de negocio** (promociones, preferencias de los inquilinos) viven en una base de datos o en una herramienta de administración de las personas que los cambian, o detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) para el comportamiento temporal.
- **Las constantes verdaderas** (el número de milisegundos en un segundo, una versión de protocolo) se quedan en el código, con nombres, usando [Reemplazar literal mágico](../reemplazar-literal-mágico/).

```typescript
// config.ts: read and validate once, at startup.
export interface MailConfig {
  apiUrl: URL;
  apiKey: string;
  defaultSender: string;
  timeoutMs: number;
  maxAttempts: number;
}

function required(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function positiveInt(env: Record<string, string | undefined>, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${raw}"`);
  return n;
}

export function loadMailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiUrl: new URL(required(env, "MAIL_API_URL")),
    apiKey: required(env, "MAIL_API_KEY"), // injected from the secret store
    defaultSender: required(env, "MAIL_DEFAULT_SENDER"),
    timeoutMs: positiveInt(env, "MAIL_TIMEOUT_MS", 5_000),
    maxAttempts: positiveInt(env, "MAIL_MAX_ATTEMPTS", 3),
  };
}

// Business settings owned by people, not by code.
export interface TenantSettings { sendShippingEmails: boolean; senderAddress?: string }
export interface TenantSettingsStore { get(tenantId: string): Promise<TenantSettings> }
export interface PromotionService { footerFor(tenantId: string, at: Date): Promise<string> }

export class OrderNotifier {
  constructor(
    private readonly config: MailConfig,
    private readonly tenants: TenantSettingsStore,
    private readonly promotions: PromotionService,
    private readonly http: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async sendShippedEmail(order: { id: string; tenantId: string; email: string }): Promise<void> {
    const settings = await this.tenants.get(order.tenantId);
    if (!settings.sendShippingEmails) return;

    const body = {
      from: settings.senderAddress ?? this.config.defaultSender,
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      text: await this.promotions.footerFor(order.tenantId, this.now()),
    };

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      const res = await this.http(new URL("send", this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.ok) return;
      if (attempt < this.config.maxAttempts) await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Composition root
// const notifier = new OrderNotifier(loadMailConfig(process.env), tenantStore, promotionService);
```

La clase ya no tiene ningún entorno, secreto, cliente ni calendario horneado. La misma compilación se ejecuta en staging contra un endpoint de correo de pruebas y en producción contra el real. Rotar la clave de API es una tarea de operaciones. Los gestores de cuenta desactivan los correos de Acme en la configuración del inquilino; marketing programa las promociones sin una publicación. En las pruebas, pasas un `http` falso y un `now` fijo, que es [Inyección de dependencias](../inyección-de-dependencias/) ordinaria. Observa que `MAIL_API_URL` debería terminar en una barra (por ejemplo `https://api.mailprovider.example/v3/`) para que `new URL("send", base)` se resuelva debajo de ella.

Si un secreto ya se envió al repositorio, quitarlo de la última versión no basta: permanece en el historial y en cada clon. Trátalo como comprometido, rótalo en el proveedor y solo entonces limpia. Para detener el siguiente, ejecuta un escáner de secretos (por ejemplo gitleaks, o el escaneo de secretos integrado en tu plataforma de código) en un hook de pre-commit y en la integración continua, y busca en la base de código hosts, identificadores de cuenta y nombres de inquilinos que parezcan específicos de un entorno.

Dos precauciones. Primero, no filtres secretos en los logs cuando registres la configuración al arrancar; registra los nombres y su presencia, no los valores. Segundo, no corrijas de más. Mover cada literal a la configuración produce archivos que nadie entiende, valores que en realidad nunca se cambian y, con el tiempo, un lenguaje de configuración que reimplementa mal el lenguaje de programación, que es el [Efecto de plataforma interna](../efecto-de-plataforma-interna/). Externaliza un valor cuando alguien que no es desarrollador lo necesita cambiar, cuando difiere entre despliegues o cuando es secreto.

## Cuándo usarlo

La codificación rígida es la elección correcta con más frecuencia de lo que sugiere su reputación:

- **Constantes verdaderas.** Las constantes físicas y matemáticas, las conversiones de unidades, los identificadores de protocolo y los códigos de estado HTTP no varían. Ponles nombre y mantenlos en el código.
- **Valores que solo cambian con el código.** Si cambiar un valor también requiere cambiar la lógica a su alrededor, un parámetro de configuración solo finge ser flexible.
- **Valores predeterminados sensatos.** Un tiempo de espera o un tamaño de página predeterminado en el código, que la configuración puede sobrescribir, mantiene el sistema ejecutable sin ninguna preparación.
- **Scripts, prototipos y pruebas.** Una migración única o un fixture de prueba con valores literales es más claro que uno que lee configuración.
- **Elecciones críticas para la seguridad.** Los algoritmos criptográficos permitidos o las versiones mínimas de TLS a menudo son más seguros fijos en el código y cambiados mediante revisión, en lugar de expuestos como parámetros ajustables en tiempo de ejecución que se pueden debilitar.

## Cuándo no usarlo

- **Credenciales y secretos, siempre.** Las claves, contraseñas, tokens y certificados nunca se deben enviar al control de versiones.
- **Cualquier cosa que difiera entre entornos.** Los hosts, puertos, nombres de colas, nombres de buckets y endpoints de funcionalidades pertenecen a la configuración del despliegue.
- **Valores que operaciones ajusta bajo presión.** Los tiempos de espera, el número de reintentos, los tamaños de pool y los límites de tasa quizá necesiten cambiar durante un incidente sin una publicación.
- **Reglas de negocio cuyos dueños no son ingenieros.** Los precios, las promociones, los umbrales y las tasas de impuestos deberían ser datos que sus dueños puedan ver y cambiar.
- **Comportamiento específico de un cliente.** Las ramas según el identificador de un inquilino o cliente pertenecen a la configuración del inquilino o a sus derechos de uso, no a las condicionales.
- **Cualquier cosa con fecha de caducidad.** El comportamiento limitado en el tiempo debería ser un interruptor o datos programados, para que no se quede después de que pase la fecha.

## Patrones relacionados

- [Número mágico](../número-mágico/): el olor de código de un literal sin nombre. Un número mágico puede ser una constante verdadera que solo necesita un nombre; la codificación rígida trata de valores que no deberían estar en el código en absoluto.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): la refactorización para los literales que sí pertenecen al código.
- [Configuración externalizada](../configuración-externalizada/): el patrón para sacar del artefacto los valores específicos del entorno.
- [Aplicación de doce factores](../aplicación-de-doce-factores/): su factor «Config» enuncia la regla de guardar la configuración en el entorno.
- [Gestión de secretos](../gestión-de-secretos/): a donde van las credenciales en lugar del código fuente.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): saca de las ramas codificadas de forma rígida el comportamiento limitado en el tiempo o por cliente.
- [Inyección de dependencias](../inyección-de-dependencias/): pasa la configuración, los relojes y los clientes desde fuera, lo que además hace que el código se pueda probar.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el fallo opuesto, cuando la configuración crece hasta convertirse en un segundo lenguaje de programación.

## Referencias y lecturas adicionales

- Adam Wiggins, «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- MITRE, «CWE-798: Use of Hard-coded Credentials», Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/798.html>
- Microsoft, «External Configuration Store pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Incluye la refactorización Replace Magic Literal. <https://refactoring.com/>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, edición del 20.º aniversario, Addison-Wesley, 2019. El tema «Configuration» recomienda parametrizar tu aplicación con configuración externa.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Sobre gestionar la configuración por separado del artefacto de compilación.
- Wikipedia, «Hard coding». <https://en.wikipedia.org/wiki/Hard_coding>
- Wikipedia, «Softcoding». <https://en.wikipedia.org/wiki/Softcoding>
- Wikipedia, «Magic number (programming)». <https://en.wikipedia.org/wiki/Magic_number_(programming)>
