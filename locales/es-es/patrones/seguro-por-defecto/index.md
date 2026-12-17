---
title: Seguro por defecto
slug: seguro-por-defecto
category: security
kind: pattern
summary: Entrega software cuya configuración de fábrica ya sea segura, para que debilitar la seguridad requiera una decisión deliberada, visible y documentada, en lugar de que fortalecerla requiera trabajo extra.
aliases:
  - Valores predeterminados seguros
  - Seguro de fábrica
  - Secure by Default
  - Secure defaults
  - Safe by default
tags:
  - configuration
  - hardening
  - secure-by-design
  - developer-experience
related:
  - valores-predeterminados-a-prueba-de-fallos
  - aceptabilidad-psicológica
  - principio-de-mínimo-privilegio
  - defensa-en-profundidad
  - convención-sobre-configuración
  - gestión-de-secretos
  - modelado-de-amenazas
  - economía-de-mecanismos
---
# Seguro por defecto

## Resumen

Seguro por defecto significa que la configuración con la que se entrega un producto es la segura. La autenticación está activada, el cifrado está activado, los listeners de red están cerrados o ligados a localhost, la salida de depuración está apagada y no hay contraseñas predeterminadas compartidas. Quien quiera una configuración menos segura puede tenerla, pero debe pedirla de forma explícita, y el producto hace visible esa decisión. La carga pasa de cada cliente al único proveedor que construye el producto.

## También conocido como

Valores predeterminados seguros (secure defaults), seguro de fábrica (safe by default). El Security Development Lifecycle de Microsoft resumía sus objetivos como «SD3+C»: seguro por diseño, seguro por defecto, seguro en el despliegue, y comunicaciones. En 2023, CISA y agencias asociadas hicieron de la seguridad por defecto uno de los dos pilares de su iniciativa Secure by Design.

## Intención

Hacer que la configuración segura sea la que obtienen las personas cuando no hacen nada, para que la seguridad no dependa de que cada operador lea, entienda y aplique correctamente una guía de endurecimiento.

## Problema

A principios de 2017, atacantes borraron o secuestraron para pedir rescate decenas de miles de bases de datos MongoDB que eran accesibles desde internet sin autenticación. Las bases de datos no habían sido hackeadas en ningún sentido ingenioso. Las versiones antiguas de MongoDB, arrancadas sin un archivo de configuración endurecido, escuchaban en todas las interfaces de red y no requerían autenticación a menos que el operador la activara. Muchos operadores nunca lo hicieron. La documentación sobre cómo asegurar una instalación había existido todo el tiempo, y no importó. MongoDB cambió el valor predeterminado para ligarse solo a localhost en la versión 3.6, publicada más tarde ese año.

La misma historia se repite con routers que vienen con `admin/admin`, buckets de almacenamiento en la nube que empiezan siendo públicos, frameworks web que imprimen stack traces en producción, y bibliotecas cuya API más fácil se salta la validación de certificados. Cada vez, la documentación del producto contiene una guía de endurecimiento, y cada vez una gran parte de las instalaciones nunca la aplica.

La guía de CISA plantea el problema sin rodeos: en lugar de establecer valores predeterminados más seguros, los fabricantes «a menudo optan por producir una guía de endurecimiento que los clientes deben implementar a su propio coste», y «depender de las guías de endurecimiento simplemente no escala». Una guía de endurecimiento es una lista de cosas que el proveedor pudo haber hecho una vez, pero que en cambio les pide a miles de clientes que hagan de forma individual, correcta y para siempre.

## Contexto y fuerzas

- **La mayoría de las personas nunca cambia los valores predeterminados.** El [efecto predeterminado](https://en.wikipedia.org/wiki/Default_effect) es uno de los hallazgos más fiables de la investigación conductual, y los operadores bajo presión de tiempo no son la excepción.
- **La comodidad vende.** Un producto que funciona en cuanto lo instalas luce mejor en una demo que uno que primero pide certificados y contraseñas.
- **La compatibilidad hacia atrás tira en sentido contrario.** Cambiar un valor predeterminado inseguro puede romper despliegues existentes que dependían de él.
- **Algunos entornos necesitan otras configuraciones.** El desarrollo local, las redes aisladas y los fixtures de prueba tienen razones reales para relajar controles.
- **Cada opción tiene un coste.** Cada configuración de seguridad añade una decisión para las personas usuarias y una combinación que tienes que probar. CISA señala que, idealmente, una configuración «no debería existir» en absoluto.
- **La responsabilidad recae en quien construye.** El proveedor entiende los riesgos del producto mejor que cualquier cliente y puede corregir un valor predeterminado una sola vez para todos.

## Solución

Elige el valor razonable más seguro para cada configuración relevante para la seguridad y hazlo el predeterminado. Exige excepciones explícitas, con nombre y visibles para cualquier cosa más débil, y rechaza de plano las excepciones más peligrosas donde nunca tienen sentido, como en producción. Elimina por completo las funciones inseguras cuando puedas, en lugar de dejarlas apagadas por defecto. Registra cada desviación de la línea base segura e informa de ella.

En concreto, un producto seguro por defecto:

- Exige autenticación desde la primera ejecución, sin contraseña predeterminada universal. O hace que quien la administra defina una durante la instalación, o genera una única por instalación.
- Cifra el tráfico de red y los secretos almacenados sin configuración extra.
- Expone la menor [superficie de ataque](https://en.wikipedia.org/wiki/Attack_surface): listeners ligados a localhost, módulos opcionales apagados, endpoints administrativos desactivados hasta que se necesiten.
- Concede a las nuevas personas usuarias e integraciones el mínimo privilegio que les permite trabajar, según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- Nombra las opciones inseguras para que parezcan inseguras (`dangerouslySetInnerHTML` en React es el ejemplo famoso) y exige una razón escrita para usarlas.
- Reemplaza la guía de endurecimiento con lo que CISA llama una «guía de relajación»: documentación de cada valor predeterminado seguro, por qué existe y qué riesgo aceptas al relajarlo.

Los participantes son:

- **Producto o biblioteca**: es dueño de los valores predeterminados y del resolvedor de configuración.
- **Resolvedor de configuración**: combina la entrada de la persona usuaria con los valores predeterminados seguros, valida las combinaciones y rechaza las prohibidas.
- **Excepciones inseguras**: opciones con nombre explícito, cada una con una razón obligatoria, que relajan un valor predeterminado.
- **Informe de seguridad**: una entrada de log al arrancar, una métrica o una página de administración que lista cada desviación activa de la línea base segura.

Distingue esto de los [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/), el principio de Saltzer y Schroeder de 1975 según el cual las decisiones de acceso deben basarse en un permiso explícito, de modo que cuando no se aplica ninguna regla la respuesta es «negar». Los valores predeterminados a prueba de fallos rigen la lógica de una verificación de acceso. Seguro por defecto rige la configuración con la que se entrega un producto. Un producto puede implementar verificaciones de acceso a prueba de fallos y aun así entregarse con un puerto de administración abierto, y al revés.

## Estructura

```mermaid
flowchart LR
    O[Operator options] --> CR[Configuration resolver]
    D[Safe defaults] --> CR
    CR -->|forbidden in production| X[Startup error]
    CR -->|allowed with reason| W[Security report and warnings]
    CR --> RC[Resolved configuration]
    RC --> S[Running service]
```

El operador proporciona solo lo que quiere cambiar. El resolvedor parte de los valores predeterminados seguros, aplica las opciones del operador y verifica las excepciones inseguras contra el entorno. Las combinaciones prohibidas detienen el servicio antes de que arranque. Las excepciones permitidas se registran y se anuncian, para que una desviación nunca pase desapercibida. El servicio solo ve la configuración resuelta.

## Ejemplo

Este resolvedor de configuración pertenece al kit interno de una empresa para servicios HTTP. Los equipos obtienen un servicio seguro con una configuración de una línea, y cada debilitamiento requiere una excepción con nombre y una razón.

```typescript
export type Environment = "development" | "test" | "production";

interface Justified {
  reason: string;
}

export interface UnsafeOverrides {
  dangerouslyAllowPlaintextHttp?: Justified;    // e.g. TLS terminated by a sidecar
  dangerouslyAllowAnyOrigin?: Justified;
  dangerouslyDisableAuthentication?: Justified;
  dangerouslyExposeErrorDetails?: Justified;
}

export interface ServiceOptions {
  name: string;
  environment: Environment;
  listenHost?: string;
  port?: number;
  tls?: { certFile: string; keyFile: string };
  allowedOrigins?: readonly string[];
  sessionTtlMinutes?: number;
  unsafe?: UnsafeOverrides;
}

export interface ResolvedConfig {
  name: string;
  listenHost: string;
  port: number;
  tls: { certFile: string; keyFile: string } | null;
  allowedOrigins: readonly string[] | "*";
  requireAuthentication: boolean;
  exposeErrorDetails: boolean;
  cookie: { secure: boolean; httpOnly: true; sameSite: "lax" | "strict" };
  sessionTtlMinutes: number;
  securityHeaders: Readonly<Record<string, string>>;
  deviations: readonly string[];
}

const SAFE_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;

const FORBIDDEN_IN_PRODUCTION: ReadonlySet<keyof UnsafeOverrides> = new Set([
  "dangerouslyDisableAuthentication",
  "dangerouslyExposeErrorDetails",
  "dangerouslyAllowAnyOrigin",
]);

export class InsecureConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsecureConfigurationError";
  }
}

export function resolveServiceConfig(options: ServiceOptions): ResolvedConfig {
  const unsafe = options.unsafe ?? {};
  const deviations: string[] = [];

  for (const [key, value] of Object.entries(unsafe) as [keyof UnsafeOverrides, Justified | undefined][]) {
    if (!value) continue;
    if (value.reason.trim().length < 10) {
      throw new InsecureConfigurationError(`${key} needs a real reason, not "${value.reason}".`);
    }
    if (options.environment === "production" && FORBIDDEN_IN_PRODUCTION.has(key)) {
      throw new InsecureConfigurationError(`${key} is not allowed in production.`);
    }
    deviations.push(`${key}: ${value.reason}`);
  }

  if (!options.tls && !unsafe.dangerouslyAllowPlaintextHttp) {
    throw new InsecureConfigurationError("TLS is required. Provide tls, or justify dangerouslyAllowPlaintextHttp.");
  }

  const plaintext = !options.tls;
  return {
    name: options.name,
    listenHost: options.listenHost ?? "127.0.0.1", // reachable from the network only when you say so
    port: options.port ?? 8443,
    tls: options.tls ?? null,
    allowedOrigins: unsafe.dangerouslyAllowAnyOrigin ? "*" : options.allowedOrigins ?? [],
    requireAuthentication: !unsafe.dangerouslyDisableAuthentication,
    exposeErrorDetails: Boolean(unsafe.dangerouslyExposeErrorDetails),
    cookie: { secure: !plaintext || options.environment === "production", httpOnly: true, sameSite: "lax" },
    sessionTtlMinutes: Math.min(options.sessionTtlMinutes ?? 30, 12 * 60),
    securityHeaders: SAFE_HEADERS,
    deviations,
  };
}
```

Usarlo tiene este aspecto. El servicio de producción solo necesita su nombre, su entorno, su certificado y el único host desde el que debe aceptar tráfico. El servicio de desarrollo puede relajar configuraciones, pero tiene que decir por qué, y el kit informa de ello al arrancar.

```typescript
declare function startService(config: ResolvedConfig): Promise<void>;
declare const metrics: { gauge(name: string, value: number, tags: Record<string, string>): void };

async function boot(options: ServiceOptions): Promise<void> {
  const config = resolveServiceConfig(options);
  for (const deviation of config.deviations) {
    console.warn(`[${config.name}] security default relaxed: ${deviation}`);
  }
  metrics.gauge("security.default_deviations", config.deviations.length, { service: config.name });
  await startService(config);
}

await boot({
  name: "inventory-api",
  environment: "production",
  listenHost: "0.0.0.0",
  tls: { certFile: "/var/run/certs/tls.crt", keyFile: "/var/run/certs/tls.key" },
  allowedOrigins: ["https://inventory.example.com"],
});

await boot({
  name: "inventory-api",
  environment: "development",
  unsafe: {
    dangerouslyAllowPlaintextHttp: { reason: "local laptop only, no TLS proxy" },
    dangerouslyExposeErrorDetails: { reason: "stack traces help during local debugging" },
  },
});
```

Fíjate en lo que obtiene un equipo sin hacer nada: autenticación activada, TLS obligatorio, CORS cerrado, detalles de errores ocultos, cookies `HttpOnly` y `Secure`, sesiones cortas y headers de seguridad configurados. Un equipo que quiera algo más débil puede tenerlo, pero aparece en la revisión de código como una palabra que empieza con «dangerously» junto a una oración que explica por qué, y en un cuadro de mando que cuenta las desviaciones por servicio.

## Cuándo usarlo

- Cualquier producto, biblioteca, framework o plataforma que otras personas instalan, configuran o usan como base.
- Plataformas internas y plantillas de servicios, donde los valores predeterminados de un equipo se convierten en la configuración de cientos de servicios.
- Dispositivos y equipos que los clientes rara vez reconfiguran después de instalarlos.
- APIs con variantes seguras e inseguras de una operación, como el escape y la salida sin procesar.
- Versiones mayores nuevas, donde tienes la oportunidad de corregir un valor predeterminado inseguro con un cambio incompatible documentado.

## Cuándo no usarlo

- Como excusa para valores predeterminados que hacen inutilizable el producto. Si el valor seguro impide que las personas terminen la configuración, van a encontrar el rodeo menos seguro. Combina este patrón con la [Aceptabilidad psicológica](../aceptabilidad-psicológica/).
- Para cambiar en silencio, en una versión de parche, un comportamiento del que dependen las personas usuarias existentes. Cambia los valores inseguros de forma deliberada, con aviso y un camino de migración.
- Para configuraciones sin impacto en la seguridad, donde un valor elegido por rendimiento o comodidad está bien.
- Como único control. Un valor predeterminado seguro protege las instalaciones nuevas; no hace nada por un operador que lo anula a propósito, así que la monitorización y la [Defensa en profundidad](../defensa-en-profundidad/) siguen importando.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Protege a las muchas personas usuarias que nunca cambian la configuración | La primera ejecución tiene más pasos (certificados, contraseñas) |
| Traslada el trabajo de seguridad de cada cliente a un solo proveedor | Cambiar un valor predeterminado existente puede romper despliegues |
| Hace que las desviaciones sean explícitas, revisables y medibles | Los valores seguros quizá no se ajusten a entornos inusuales |
| Reduce la guía de endurecimiento y el margen de error | Quienes desarrollan pueden copiar excepciones «dangerously» sin leerlas |
| Reduce la superficie de ataque de una instalación típica | Más código de validación en la gestión de la configuración |

La tensión central está entre la seguridad y la comodidad en el primer contacto. Los valores predeterminados inseguros hacen que un producto sea rápido de probar y fácil de mostrar; los seguros añaden pasos a la primera hora y protegen todas las horas siguientes. Resuélvela automatizando los pasos seguros (generar certificados, generar credenciales únicas, ofrecer una configuración guiada) para que lo seguro también sea rápido, y manteniendo las relajaciones posibles pero llamativas.

## Notas de implementación

- **Prefiere eliminar funciones a apagarlas por defecto.** Un protocolo que ya no entregas no se puede volver a activar por error.
- **Genera las credenciales, nunca las incrustes.** Los secretos únicos por instalación van en un almacén como el que describe la [Gestión de secretos](../gestión-de-secretos/), no en tu árbol de código fuente.
- **Falla al arrancar, no en tiempo de ejecución.** Rechaza una configuración de producción insegura antes de que el proceso acepte tráfico.
- **Haz que la API segura sea la corta.** `render(text)` escapa; `renderTrustedHtml(html)` no. Quienes desarrollan eligen el nombre más corto.
- **Escribe una guía de relajación.** Para cada valor predeterminado, documenta contra qué protege y qué aceptas al relajarlo.
- **Mide las desviaciones.** Cuenta las excepciones por servicio y por tipo; un conteo en aumento es señal de que un valor predeterminado está mal o falta una guía.
- **Revisa los valores predeterminados con [Modelado de amenazas](../modelado-de-amenazas/).** Las amenazas nuevas cambian lo que significa «seguro». Las versiones de TLS, las suites de cifrado y la duración de las sesiones envejecen.
- **Los valores predeterminados son convenciones.** La [Convención sobre configuración](../convención-sobre-configuración/) también funciona para la seguridad: el camino convencional debe ser el seguro.

## Usos conocidos

- MongoDB 3.6 cambió el enlace de red predeterminado a localhost después de la explotación masiva de bases de datos expuestas y sin autenticación.
- Amazon S3 empezó a activar Block Public Access y a desactivar las listas de control de acceso por defecto para los buckets nuevos en abril de 2023.
- OpenBSD lleva mucho tiempo promoviendo «seguro por defecto», entregándose con los servicios apagados y afirmando muy pocas vulnerabilidades remotas en la instalación predeterminada durante décadas.
- React escapa los valores que se renderizan en JSX, y la alternativa sin escape se llama `dangerouslySetInnerHTML`.
- Ruby on Rails activa por defecto la protección contra la falsificación de solicitudes entre sitios en las aplicaciones nuevas.
- La guía Secure by Design de CISA les pide a los fabricantes eliminar las contraseñas predeterminadas, hacer que el MFA para administradores sea obligatorio salvo exclusión explícita, y ofrecer logs e inicio de sesión único sin coste adicional.

## Patrones relacionados

- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): las verificaciones de acceso niegan a menos que se conceda el permiso; seguro por defecto trata de la configuración entregada.
- [Aceptabilidad psicológica](../aceptabilidad-psicológica/): los valores seguros también deben ser usables, o las personas los anulan.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): las cuentas, los tokens y las integraciones nuevas deberían empezar con derechos mínimos.
- [Defensa en profundidad](../defensa-en-profundidad/): los valores predeterminados son una capa; otras detectan las anulaciones deliberadas o por error.
- [Convención sobre configuración](../convención-sobre-configuración/): el camino convencional es el camino seguro.
- [Gestión de secretos](../gestión-de-secretos/): donde viven las credenciales generadas por instalación.
- [Modelado de amenazas](../modelado-de-amenazas/): te dice qué valores predeterminados importan y cuándo cambiarlos.
- [Economía de mecanismos](../economía-de-mecanismos/): menos configuraciones significan menos formas de configurar mal.

## Referencias y lecturas adicionales

- CISA y agencias asociadas, *Shifting the Balance of Cybersecurity Risk: Principles and Approaches for Secure by Design Software*, octubre de 2023 (publicado por primera vez en abril de 2023). <https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf>
- CISA, «Secure by Design». <https://www.cisa.gov/securebydesign>
- Michael Howard y Steve Lipner, *The Security Development Lifecycle*, Microsoft Press, 2006.
- Michael Howard y David LeBlanc, *Writing Secure Code*, 2.ª edición, Microsoft Press, 2002.
- UK National Cyber Security Centre, «Secure by default». <https://www.ncsc.gov.uk/information/secure-default>
- OWASP Foundation, «A05:2021 Security Misconfiguration», OWASP Top 10. <https://owasp.org/Top10/A05_2021-Security_Misconfiguration/>
- Documentación de MongoDB, «IP Binding in Self-Managed Deployments». <https://www.mongodb.com/docs/manual/core/security-mongodb-configuration/>
- AWS News Blog, «Heads-Up: Amazon S3 Security Changes Are Coming in April of 2023». <https://aws.amazon.com/blogs/aws/heads-up-amazon-s3-security-changes-are-coming-in-april-of-2023/>
- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, vol. 63, núm. 9, 1975. El origen de los valores predeterminados a prueba de fallos. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, «Secure by design». <https://en.wikipedia.org/wiki/Secure_by_design>
