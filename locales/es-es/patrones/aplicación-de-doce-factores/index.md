---
title: Aplicación de doce factores
slug: aplicación-de-doce-factores
category: cloud
kind: pattern
summary: Doce prácticas para construir servicios que se despliegan limpiamente en plataformas en la nube, manteniendo la configuración en el entorno, los procesos sin estado y desechables, los servicios de respaldo intercambiables y las compilaciones separadas de las publicaciones.
aliases:
  - Aplicación 12 factores
  - Los doce factores
  - Twelve-Factor App
  - 12-Factor App
  - The Twelve Factors
tags:
  - cloud-native
  - deployment
  - configuration
  - operations
  - portability
related:
  - configuración-externalizada
  - compila-una-vez-despliega-muchas
  - infraestructura-inmutable
  - escalado-automático
  - agregación-de-registros
  - registro-estructurado
  - chasis-de-microservicios
  - gestión-de-secretos
---
# Aplicación de doce factores

## Resumen

La [Twelve-Factor App](https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology) es un conjunto de doce prácticas, puesto por escrito por Adam Wiggins y sus colegas en Heroku en 2011, para construir servicios de red que una plataforma pueda compilar, configurar, ejecutar, escalar y reemplazar sin un tratamiento especial. Sus movimientos centrales son: un código base por app, dependencias explícitas, configuración en el entorno, servicios de respaldo como recursos adjuntos, separación estricta entre compilación, publicación y ejecución, procesos sin estado y desechables, y registros como flujos de eventos. La mayor parte de lo que significa «cloud-native» en la práctica viene de ahí.

## También conocido como

Aplicación 12 factores (12-Factor App), los doce factores (the twelve factors). *Beyond the Twelve-Factor App* de Kevin Hoffman extiende la lista a quince, agregando API primero, telemetría y autenticación y autorización.

## Intención

Hacer que una aplicación sea portable entre entornos y proveedores, segura de desplegar de forma continua y capaz de escalar ejecutando más copias, eliminando cada dependencia oculta de una máquina particular, un archivo de configuración particular o la memoria de una instancia particular.

## Problema

Un servicio de facturación de suscripciones empezó su vida en dos máquinas virtuales construidas a mano. Funciona, pero cada cambio es todo un evento. La configuración vive en `config/production.json`, confirmada en el repositorio con la contraseña de la base de datos. Staging usa un archivo distinto que alguien edita a mano en el servidor. El servicio escribe las facturas en `/var/app/invoices` en el disco local y registra en `/var/log/billing.log`, rotado por un cron job. Las sesiones de las personas usuarias se guardan en la memoria del proceso, así que el balanceador de carga necesita sesiones pegajosas. Una limpieza nocturna se ejecuta como un cron job solo en el servidor 1, desde un script que no está en el repositorio.

El equipo quiere pasar a contenedores y ejecutar cinco instancias detrás de un balanceador de carga. Cada uno de esos hábitos se rompe: la imagen no puede contener secretos de producción, las facturas escritas en una instancia son invisibles para las demás, los registros desaparecen cuando se reemplaza un contenedor, las sesiones se pierden cuando se escala hacia adentro una instancia y nadie puede decir qué código ejecuta el proceso de limpieza. La aplicación no es mala; simplemente supone que es dueña de una máquina específica y de vida larga.

## Contexto y fuerzas

- **Las plataformas reemplazan los procesos libremente.** Los orquestadores y el [Escalado automático](../escalado-automático/) inician, detienen y mueven instancias en cualquier momento.
- **La misma compilación debe ejecutarse en todos lados.** Desarrollo, staging y producción deberían diferir solo en la configuración.
- **Los secretos no deben vivir en el código.** Los repositorios se copian, se bifurcan y se filtran.
- **Los equipos despliegan seguido.** Cada despliegue debería ser rutinario, reversible e idéntico en su mecánica.
- **Las personas desarrolladoras quieren paridad local.** Los errores que aparecen solo en producción porque usa una base de datos o una cola distinta son caros.
- **Los sistemas reales tienen estado.** Algo debe guardar las sesiones, los archivos y los datos; la pregunta es dónde.
- **Los factores son opiniones de una plataforma.** Algunos, como las variables de entorno para todo, se tensan a escala.

## Solución

Aplica los doce factores como restricciones de diseño:

1. **Código base**: un código base por app, gestionado con control de versiones, desplegado muchas veces. El código compartido se vuelve una biblioteca.
2. **Dependencias**: declara todas las dependencias de forma explícita (un lockfile) y aíslalas; nunca dependas de paquetes instalados en todo el sistema.
3. **Configuración**: guarda en el entorno, no en el código, todo lo que varía entre despliegues.
4. **Servicios de respaldo**: trata las bases de datos, las colas, las cachés y los servicios de correo como recursos adjuntos identificados por URL, intercambiables sin cambios de código.
5. **Compilación, publicación, ejecución**: compila un artefacto una vez, combínalo con la configuración para formar una publicación inmutable y numerada, y ejecuta publicaciones; nunca parches el código en tiempo de ejecución.
6. **Procesos**: ejecuta la app como procesos sin estado que no comparten nada; el estado persistente va a los servicios de respaldo.
7. **Vinculación de puertos**: la app es autocontenida y exporta su servicio vinculándose a un puerto.
8. **Concurrencia**: escala hacia afuera ejecutando más procesos, con distintos tipos de procesos para distintas cargas de trabajo (web, worker).
9. **Desechabilidad**: arranca rápido, apágate de forma ordenada ante `SIGTERM` y tolera la muerte súbita.
10. **Paridad entre desarrollo y producción**: mantén desarrollo, staging y producción lo más parecidos posible en tiempo, personas y herramientas.
11. **Registros**: escribe los registros como un flujo de eventos sin búfer hacia la salida estándar; el entorno los enruta y los guarda.
12. **Procesos de administración**: ejecuta las tareas únicas (migraciones, limpiezas) como procesos de la misma publicación y configuración que la app.

Los participantes son la aplicación, la plataforma que la ejecuta (que proporciona la configuración y enruta los registros), los servicios de respaldo a los que se adjunta y el pipeline de despliegue que convierte los commits en publicaciones.

## Estructura

```mermaid
flowchart LR
    Repo[(Codebase)] --> Build[Build: artifact v42]
    Build --> Release[Release 118 = artifact v42 + config]
    Config[Environment config] --> Release
    Release --> Web1[web process]
    Release --> Web2[web process]
    Release --> Worker[worker process]
    Release --> Admin[one-off admin process]
    Web1 & Web2 & Worker & Admin -->|URLs from config| BS[(Backing services: database, queue, object storage)]
    Web1 & Web2 & Worker & Admin -->|stdout| Logs[Log router]
```

Un commit produce un artefacto de compilación. Combinarlo con la configuración de un entorno da una publicación, que es inmutable y tiene un identificador al que puedes volver. La plataforma ejecuta tantos procesos de cada tipo como se necesiten a partir de esa publicación. Cada proceso encuentra sus servicios de respaldo mediante la configuración, no guarda nada importante de forma local y escribe los registros en la salida estándar para que la plataforma los recolecte. Las tareas de administración se ejecutan como procesos de vida corta de la misma publicación, así que ven el mismo código y la misma configuración que la app.

## Ejemplo

Aquí está el servicio de facturación rehecho alrededor de los factores que más afectan al código: configuración (III), servicios de respaldo (IV), procesos y vinculación de puertos (VI, VII), desechabilidad (IX), registros (XI) y procesos de administración (XII). Primero, la configuración se lee del entorno una vez, se valida al arrancar, y el fallo es inmediato y ruidoso.

```typescript
export interface Config {
  port: number;
  databaseUrl: URL;
  queueUrl: URL;
  invoiceBucketUrl: URL;
  logLevel: "debug" | "info" | "warn" | "error";
  shutdownGraceMs: number;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const logLevel = env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) throw new Error(`Invalid LOG_LEVEL ${logLevel}`);
  return {
    port: Number.parseInt(env.PORT ?? "8080", 10),
    databaseUrl: new URL(required(env, "DATABASE_URL")),
    queueUrl: new URL(required(env, "QUEUE_URL")),
    invoiceBucketUrl: new URL(required(env, "INVOICE_BUCKET_URL")),
    logLevel: logLevel as Config["logLevel"],
    shutdownGraceMs: Number.parseInt(env.SHUTDOWN_GRACE_MS ?? "10000", 10),
  };
}

// Factor XI: one JSON event per line on stdout. Routing and retention are the platform's job.
export function log(level: Config["logLevel"], message: string, fields: Record<string, unknown> = {}): void {
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, message, release: process.env.RELEASE_ID, ...fields }) + "\n");
}
```

El proceso web vincula su propio puerto, no guarda estado de sesión ni de archivos de forma local y drena ante `SIGTERM`. Las facturas van al almacenamiento de objetos y las sesiones a la base de datos, ambos alcanzados mediante URLs de la configuración, así que cualquier instancia puede atender cualquier solicitud.

```typescript
import { createServer } from "node:http";

export interface InvoiceStore { put(invoiceId: string, pdf: Uint8Array): Promise<void> }
export interface BillingDb {
  createInvoice(customerId: string, amountCents: number): Promise<{ id: string; pdf: Uint8Array }>;
  close(): Promise<void>;
}

export async function startWeb(config: Config, db: BillingDb, invoices: InvoiceStore): Promise<void> {
  const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/healthz") return void res.writeHead(200).end("ok");
    if (req.method === "POST" && req.url?.startsWith("/customers/") && req.url.endsWith("/invoices")) {
      const customerId = req.url.split("/")[2] ?? "";
      try {
        const invoice = await db.createInvoice(customerId, 4_900);
        await invoices.put(invoice.id, invoice.pdf); // never the local disk
        log("info", "invoice created", { customerId, invoiceId: invoice.id });
        return void res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify({ id: invoice.id }));
      } catch (error) {
        log("error", "invoice failed", { customerId, error: String(error) });
        return void res.writeHead(500).end();
      }
    }
    res.writeHead(404).end();
  });

  server.listen(config.port, () => log("info", "listening", { port: config.port }));

  // Factor IX: stop accepting work, finish in-flight requests, release resources, exit.
  process.once("SIGTERM", () => {
    log("info", "shutting down");
    const forceExit = setTimeout(() => process.exit(1), config.shutdownGraceMs);
    server.close(async () => {
      await db.close();
      clearTimeout(forceExit);
      process.exit(0);
    });
  });
}
```

La limpieza que antes era un script de cron en un servidor se vuelve un proceso de administración en el mismo código base. La plataforma lo ejecuta desde la publicación actual, por ejemplo, como un proceso programado que arranca la misma imagen con un comando distinto.

```typescript
// bin/purge-drafts.ts, run as: node dist/bin/purge-drafts.js --older-than-days=30
import { parseArgs } from "node:util";

export async function purgeDrafts(db: { deleteDraftsBefore(cutoff: Date): Promise<number> }): Promise<void> {
  const { values } = parseArgs({ options: { "older-than-days": { type: "string", default: "30" } } });
  const days = Number.parseInt(values["older-than-days"] ?? "30", 10);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const deleted = await db.deleteDraftsBefore(cutoff);
  log("info", "purged draft invoices", { deleted, cutoff: cutoff.toISOString() });
}
```

Fuera del código, el pipeline compila una imagen de contenedor por commit (factores I, II, V), la plataforma inyecta `DATABASE_URL` y sus compañeras por entorno, y las personas desarrolladoras ejecutan localmente los mismos motores de base de datos y de colas en contenedores (factor X).

## Cuándo usarlo

- Construyes servicios web, APIs o workers que se ejecutarán en una plataforma como servicio, un orquestador de contenedores o funciones serverless.
- Quieres escalar de forma horizontal y dejar que la plataforma reemplace las instancias libremente.
- Despliegas seguido y necesitas que cada entorno ejecute artefactos idénticos con configuración distinta.
- Estás moviendo una aplicación de vida larga y configurada a mano a contenedores y necesitas una lista de verificación de lo que se va a romper.
- Varios equipos construyen servicios que opera un solo equipo de plataforma, y quieres que se comporten de forma predecible.

## Cuándo no usarlo

- El software no es un servicio de red: las aplicaciones de escritorio, las apps móviles, el firmware embebido y las bibliotecas tienen modelos de despliegue distintos.
- El sistema tiene estado de forma inherente a nivel de proceso, como un motor de base de datos, un servidor de juegos que guarda una partida en vivo o un procesador de flujos con almacenes de estado locales; aplica los factores de forma selectiva.
- La configuración es grande, estructurada o cambia en tiempo de ejecución; las variables de entorno planas se vuelven inmanejables, y un servicio de configuración con [Configuración externalizada](../configuración-externalizada/) encaja mejor.
- La política de secretos prohíbe las variables de entorno (pueden filtrarse por volcados de caídas, procesos hijos y diagnósticos); monta los secretos como archivos u obtenlos de un servicio de [Gestión de secretos](../gestión-de-secretos/) en su lugar.
- Tratas la lista como una lista de cumplimiento por sí misma; un factor que no resuelve ningún problema que tengas es ceremonia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El mismo artefacto se ejecuta en cada entorno, así que los despliegues son predecibles | Las variables de entorno planas son un formato débil para la configuración compleja |
| Los procesos sin estado y desechables hacen rutinarios el escalamiento y la recuperación | Empuja todo el estado a los servicios de respaldo, que se vuelven dependencias críticas |
| Portable entre proveedores y plataformas | Supone una plataforma capaz para los registros, la inyección de configuración y la gestión de procesos |
| Un contrato claro entre personas desarrolladoras y operadoras | Escrita en 2011; dice poco sobre observabilidad, seguridad o APIs |
| Incorporación fácil: una persona desarrolladora nueva necesita el repo y unas cuantas variables | La adherencia literal (por ejemplo, «un código base por app») choca con los monorepos |

La tensión central está entre la portabilidad y la riqueza. Los factores hacen que una aplicación sea fácil de ejecutar para cualquier plataforma manteniendo muy pequeño su contrato con el mundo exterior: variables de entorno de entrada, un puerto y la salida estándar de salida, URLs hacia los servicios de respaldo. Ese contrato pequeño es lo que hace durable el enfoque, y también es lo que se queda corto conforme crecen los sistemas: las variables de entorno no pueden expresar configuración estructurada o dinámica, la salida estándar lleva los registros pero no las métricas ni las trazas, y la falta de estado solo mueve el estado a otro sitio. Trata los factores como valores por defecto de los que te apartas de forma consciente, conservando el espíritu (sin dependencias ocultas de máquinas, publicaciones inmutables, procesos desechables) incluso cuando cambia la letra.

## Notas de implementación

- **Valida la configuración al arrancar.** Falla rápido ante variables faltantes o mal formadas, antes de que el proceso informe que está listo. Lee la configuración una vez en un objeto tipado, en lugar de leer `process.env` por todo el código.
- **Mantén los secretos fuera de las variables de entorno simples cuando puedas.** Muchas plataformas te permiten montar los secretos como archivos o inyectarlos desde un vault; el principio del factor (configuración fuera del código) todavía se cumple.
- **Compila una vez.** Etiqueta los artefactos por commit y promueve el mismo artefacto entre entornos, como se describe en [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/).
- **Registra eventos estructurados.** Un objeto JSON por línea en la salida estándar, recolectado por la [Agregación de registros](../agregación-de-registros/). Consulta [Registro estructurado](../registro-estructurado/).
- **Gestiona `SIGTERM` como se debe.** Deja de aceptar trabajo nuevo, termina o devuelve el trabajo en vuelo, cierra las conexiones y sal dentro del periodo de gracia de la plataforma. Haz idempotente el trabajo para que la muerte súbita sea sobrevivible.
- **Sin sesiones pegajosas.** Guarda las sesiones en un almacén compartido o en tokens firmados.
- **Ejecuta las migraciones como procesos de administración.** Usa la misma imagen y configuración que la publicación, y haz las migraciones compatibles hacia atrás para que los procesos antiguos y nuevos puedan ejecutarse lado a lado durante un despliegue progresivo.
- **Usa contenedores para la paridad.** Ejecuta localmente los motores reales de base de datos y de colas en lugar de sustitutos ligeros.
- **Codifica el contrato.** Un [Chasis de microservicios](../chasis-de-microservicios/) o una plantilla de servicio puede integrar la carga de configuración, el registro, las revisiones de salud y la gestión del apagado en cada servicio nuevo.

## Usos conocidos

- Heroku, donde se puso por escrito la metodología y cuya plataforma impone muchos de los factores.
- Cloud Foundry, Google App Engine, Azure App Service y Google Cloud Run, que siguen el mismo modelo de configuración por entorno, vinculación de puertos e instancias desechables.
- Los despliegues de Kubernetes, cuyos ConfigMaps, Secrets, actualizaciones progresivas y secuencia de apagado de `SIGTERM` y luego kill se alinean de cerca con los factores.
- Frameworks como Spring Boot y muchas plantillas de servicios en Node.js, que leen la configuración de las variables de entorno y registran en la salida estándar por defecto.

## Patrones relacionados

- [Configuración externalizada](../configuración-externalizada/): el patrón general detrás del factor III, incluidos los servidores de configuración que van más allá de las variables de entorno.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la práctica de entrega que el factor V hace posible.
- [Infraestructura inmutable](../infraestructura-inmutable/): aplica la idea de la publicación inmutable a los servidores además del código.
- [Escalado automático](../escalado-automático/): depende de los factores VI, VIII y IX para agregar y quitar procesos de forma segura.
- [Agregación de registros](../agregación-de-registros/): el lado de la plataforma del factor XI.
- [Registro estructurado](../registro-estructurado/): hace que el flujo de registros del factor XI se pueda buscar.
- [Chasis de microservicios](../chasis-de-microservicios/): empaqueta el comportamiento de doce factores en una base reutilizable para los servicios nuevos.
- [Gestión de secretos](../gestión-de-secretos/): el hogar más seguro para la parte más sensible de la configuración.

## Referencias y lecturas adicionales

- Adam Wiggins, «The Twelve-Factor App», 2011. <https://12factor.net/>
- Adam Wiggins, «III. Config», The Twelve-Factor App. <https://12factor.net/config>
- Kevin Hoffman, *Beyond the Twelve-Factor App*, O'Reilly, 2016.
- Martin Fowler y James Lewis, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Chris Richardson, «Pattern: Microservice chassis», microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Trata la compilación única y la promoción de los mismos binarios, de la que depende el factor V.
- Wikipedia, «Twelve-Factor App methodology». <https://en.wikipedia.org/wiki/Twelve-Factor_App_methodology>
