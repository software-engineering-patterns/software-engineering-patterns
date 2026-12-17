---
title: Servidor copo de nieve
slug: servidor-copo-de-nieve
category: anti-patterns
kind: anti-pattern
summary: Un servidor cuya configuración se ha ajustado a mano con el tiempo hasta que nadie la puede reproducir, así que es frágil, único y da miedo cambiarlo.
aliases:
  - Copo de nieve
  - Servidor mascota
  - Artefacto frágil
  - Snowflake Server
  - Snowflake
  - Pet server
  - Fragile artifact
tags:
  - infrastructure
  - operations
  - configuration-management
  - devops
related:
  - servidor-fénix
  - infraestructura-inmutable
  - infraestructura-como-código
  - gitops
  - configuración-externalizada
  - compila-una-vez-despliega-muchas
  - pipeline-de-despliegue
  - desarrollador-héroe
---
# Servidor copo de nieve

## Resumen

Un servidor copo de nieve es una máquina cuyo estado es la suma de años de cambios manuales: paquetes instalados a mano, archivos de configuración editados por [SSH (Secure Shell)](https://en.wikipedia.org/wiki/Secure_Shell), un cron job que alguien añadió durante un incidente, un parámetro del kernel ajustado para una prueba de carga que ya nadie recuerda. Como un copo de nieve, es único, y como un copo de nieve, es delicado. Funciona, pero nadie puede decir exactamente por qué, nadie puede construir otro y todos tienen miedo de tocarlo. Martin Fowler le puso nombre al patrón en 2012; la cura es definir los servidores en código y reconstruirlos a menudo.

## También conocido como

Copo de nieve, servidor mascota (de la analogía de «mascotas contra ganado», donde a las mascotas se les pone nombre y se les cuida hasta que sanan y al ganado se le numera y se le reemplaza), o «artefacto frágil», el término que usa *The Visible Ops Handbook* para la infraestructura que se rompe con más frecuencia y que la gente teme cambiar. El proceso de fondo a menudo se llama deriva de la configuración.

## Síntomas

- **El servidor tiene nombre y personalidad.** La gente dice «`billing-prod-01` es un poco especial con los reinicios» como si describiera a un compañero de trabajo.
- **Nadie sabe cómo se construyó.** No hay ningún script, imagen ni receta que produzca una máquina idéntica, o el que existe lleva años desactualizado.
- **Staging no coincide con producción.** Los bugs aparecen solo en producción porque los dos entornos se fueron separando.
- **Los cambios se hacen por SSH.** Las correcciones durante los incidentes se aplican directamente en la máquina y nunca se escriben de vuelta en ningún sitio.
- **Las actualizaciones se posponen indefinidamente.** El sistema operativo va varias versiones atrás porque nadie se atreve a parchearlo.
- **La recuperación ante desastres es teórica.** Existen copias de seguridad de los datos, pero nadie ha probado reconstruir la máquina desde cero.
- **Una sola persona es la guardiana del servidor.** Los cambios esperan al ingeniero que «conoce esa máquina», un camino directo al problema del [Desarrollador héroe](../desarrollador-héroe/).

## Causas

- **Las operaciones manuales como valor predeterminado.** Cuando la forma más rápida de arreglar algo es entrar y editar un archivo, eso es lo que pasa, sobre todo a las 3:00.
- **Máquinas de larga vida.** Cuanto más vive un servidor, más cambios únicos acumula. Fowler observa que incluso los servidores construidos con un script se desvían a menos que se reconstruyan o se sincronicen de forma continua.
- **Ninguna fuente única de verdad.** La configuración vive en la máquina y no en el control de versiones, así que no hay nada contra qué comparar.
- **Miedo al tiempo fuera de servicio.** Reconstruir parece arriesgado, así que la gente parchea en su lugar, lo que hace todavía más arriesgado reconstruir.
- **Huecos en las herramientas.** Los equipos que adoptaron la automatización para los servidores nuevos a menudo dejan intactos los más antiguos y más críticos.

## Consecuencias

- **Recuperación lenta y arriesgada.** Cuando un copo de nieve muere, reconstruirlo significa hacer arqueología: leer el historial de la shell, comparar con otras máquinas y adivinar.
- **Bugs que no se pueden reproducir.** El comportamiento depende de un estado que solo existe en esa máquina, así que los problemas no se pueden reproducir en los entornos de prueba.
- **Exposición de seguridad.** Los paquetes sin parchear y los servicios olvidados se acumulan porque las actualizaciones dan miedo.
- **El escalado está bloqueado.** No puedes añadir una segunda instancia detrás de un balanceador de carga si no puedes volver a construir la primera.
- **Las auditorías fallan.** Nadie puede mostrar qué está instalado ni por qué, lo que importa para los regímenes de cumplimiento que exigen control de cambios.

## Ejemplo

La fragilidad no está solo en el sistema operativo. Las aplicaciones desplegadas en copos de nieve empiezan a depender en silencio de sus peculiaridades. Aquí hay parte de un servicio de facturación que lleva cinco años ejecutándose en la misma máquina virtual:

```typescript
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// Added during the 2021 tax change. The file was copied onto the box by hand.
const taxOverrides = existsSync("/opt/invoicing/tax-overrides.json")
  ? JSON.parse(readFileSync("/opt/invoicing/tax-overrides.json", "utf8"))
  : {};

export function renderInvoicePdf(invoiceId: string, html: string): Buffer {
  // wkhtmltopdf 0.12.4 was installed manually; 0.12.6 changes page margins.
  return execSync(`wkhtmltopdf --quiet - /tmp/${invoiceId}.pdf && cat /tmp/${invoiceId}.pdf`, { input: html });
}

export function smtpHost(): string {
  // /etc/hosts on this machine maps "mailrelay" to the old relay's private IP address.
  return "mailrelay";
}

export function taxRateFor(region: string): number {
  return taxOverrides[region] ?? defaultRates[region] ?? 0;
}

const defaultRates: Record<string, number> = { "US-CA": 0.0725, "US-NY": 0.04 };
```

Nada aquí falla en la máquina actual. Movido a una nueva, el servicio pierde en silencio sus excepciones de impuestos, genera facturas con márgenes distintos y no puede enviar correos. Ninguna de esas dependencias aparece en el repositorio, en el pipeline de despliegue ni en la documentación, así que la mudanza «funciona» hasta que los clientes reciben facturas equivocadas.

## Solución refactorizada

La corrección tiene dos mitades: hacer que el servidor se pueda reproducir a partir de código, y hacer que la aplicación declare lo que necesita.

1. **Recoge el estado actual.** Haz un inventario de los paquetes, archivos, usuarios, entradas de cron y ajustes de red del copo de nieve. Trata las sorpresas como hallazgos, no como trivia.
2. **Exprésalo como código.** Usa [Infraestructura como código](../infraestructura-como-código/) para describir la máquina o, mejor aún, un contenedor o una imagen de máquina que contenga todo lo que necesita el servicio.
3. **Mueve las dependencias de la aplicación a la aplicación.** La configuración pertenece al despliegue, mediante [Configuración externalizada](../configuración-externalizada/), y los binarios pertenecen a la imagen.
4. **Reconstruye a menudo.** Un [Servidor fénix](../servidor-fénix/) se reconstruye desde cero con regularidad para que la deriva no se pueda acumular. Yendo más allá, la [Infraestructura inmutable](../infraestructura-inmutable/) nunca cambia un servidor en ejecución; los cambios se entregan como una imagen nueva.
5. **Detecta la deriva.** Si quedan algunas máquinas de larga vida, compara de forma continua su estado real con el estado declarado, el enfoque que Fowler llama sincronización de la configuración y que [GitOps](../gitops/) automatiza para los clústeres.

Del lado de la aplicación, el servicio de facturación ahora valida su entorno al arrancar en lugar de depender de archivos que casualmente existen:

```typescript
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

interface InvoicingConfig {
  smtpHost: string;
  taxOverridesPath: string;
  pdfRendererVersion: string;
}

function loadConfig(env: NodeJS.ProcessEnv): InvoicingConfig {
  const missing = ["SMTP_HOST", "TAX_OVERRIDES_PATH", "PDF_RENDERER_VERSION"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  return {
    smtpHost: env.SMTP_HOST!,
    taxOverridesPath: env.TAX_OVERRIDES_PATH!,
    pdfRendererVersion: env.PDF_RENDERER_VERSION!,
  };
}

async function verifyEnvironment(config: InvoicingConfig): Promise<Record<string, number>> {
  const { stdout } = await run("wkhtmltopdf", ["--version"]);
  if (!stdout.includes(config.pdfRendererVersion)) {
    throw new Error(`Expected wkhtmltopdf ${config.pdfRendererVersion}, found: ${stdout.trim()}`);
  }
  // Tax overrides ship in the image from version control, never copied by hand.
  return JSON.parse(await readFile(config.taxOverridesPath, "utf8")) as Record<string, number>;
}

// Usage at startup: fail fast on a machine that does not match the declared environment.
const config = loadConfig(process.env);
const taxOverrides = await verifyEnvironment(config);
console.log(`Invoicing ready: smtp=${config.smtpHost}, ${Object.keys(taxOverrides).length} tax overrides`);
```

La definición de la imagen fija la versión del renderizador y copia `tax-overrides.json` del repositorio; el despliegue asigna las tres variables de entorno; y el relevo de correo es un nombre DNS (Domain Name System) real gestionado en código en lugar de una entrada de `/etc/hosts`. La misma imagen se ejecuta en staging y en producción, siguiendo [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/), así que las diferencias entre entornos se reducen a la configuración declarada. Si falta algo, el servicio se niega a arrancar, lo que es mucho mejor que ejecutarse y producir facturas equivocadas.

La prueba final es simple: destruye el servidor en un entorno de pruebas y reconstrúyelo sin ningún paso humano. Si eso funciona, ya no es un copo de nieve. Repetirlo de forma programada lo mantiene así.

## Cuándo usarlo

Un servidor configurado a mano puede ser una elección razonable y deliberada cuando:

- **Es un experimento de vida corta**, como un spike para evaluar una base de datos, que se va a borrar en días y no atiende a ninguna persona usuaria.
- **El hardware o la licencia de verdad son únicos**, por ejemplo una máquina de laboratorio conectada a equipo especializado, y la automatización costaría más de lo que ahorra. Incluso entonces, documenta cada cambio en el control de versiones.
- **Estás aprendiendo.** Configurar un servidor a mano una vez es una buena forma de entender lo que tu automatización hará después.

## Cuándo no usarlo

- **Cuando el servidor atiende tráfico de producción** o guarda datos de los que depende el negocio.
- **Cuando necesitas más de uno**, para escalar, para redundancia o para entornos separados.
- **Cuando el sistema tiene requisitos de cumplimiento** de control de cambios y pistas de auditoría.
- **Cuando el equipo cambia.** Un servidor que solo una persona puede mantener es un riesgo de personal además de uno técnico.
- **Cuando el sistema operativo o el entorno de ejecución necesitan parches regulares**, que es casi siempre.

## Patrones relacionados

- [Servidor fénix](../servidor-fénix/): el remedio directo; los servidores se reconstruyen desde cero con regularidad para que no puedan desviarse.
- [Infraestructura inmutable](../infraestructura-inmutable/): va más allá al nunca modificar un servidor en ejecución; cada cambio es una imagen nueva.
- [Infraestructura como código](../infraestructura-como-código/): la práctica que hace que los servidores se puedan reproducir a partir de definiciones en el control de versiones.
- [GitOps](../gitops/): reconcilia de forma continua los sistemas en ejecución con el estado declarado en un repositorio, detectando la deriva de forma automática.
- [Configuración externalizada](../configuración-externalizada/): saca los ajustes de la máquina y los lleva a una configuración explícita y versionada.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): un solo artefacto en todos los entornos quita una fuente importante de deriva.
- [Pipeline de despliegue](../pipeline-de-despliegue/): hace que la ruta automatizada sea la única ruta a producción.
- [Desarrollador héroe](../desarrollador-héroe/): la contraparte humana; un servidor copo de nieve por lo general tiene un solo guardián.

## Referencias y lecturas adicionales

- Martin Fowler, «SnowflakeServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Martin Fowler, «PhoenixServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Kief Morris, «ImmutableServer», martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, «ConfigurationSynchronization», martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020.
- Kevin Behr, Gene Kim y George Spafford, *The Visible Ops Handbook*, IT Process Institute, 2004. Introduce los «artefactos frágiles» y el control de cambios para ellos.
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Sobre gestionar la infraestructura y los entornos como código.
- Wikipedia, «Infrastructure as code». <https://en.wikipedia.org/wiki/Infrastructure_as_code>
