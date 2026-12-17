---
title: Plantilla de servicio
slug: plantilla-de-servicio
category: microservices
kind: pattern
summary: Empieza cada servicio nuevo copiando un esqueleto de proyecto mantenido y funcional que ya contiene la configuración de compilación, despliegue y operación que espera tu organización.
aliases:
  - Andamiaje de servicio
  - Plantilla de proyecto
  - Plantilla inicial
  - Service Template
  - Service Scaffold
  - Project Template
  - Starter Template
tags:
  - microservices
  - scaffolding
  - developer-experience
  - platform-engineering
related:
  - chasis-de-microservicios
  - camino-dorado
  - convención-sobre-configuración
  - configuración-externalizada
  - monitorización-de-extremos-de-salud
  - arquitectura-de-microservicios
  - servicio-por-equipo
---
# Plantilla de servicio

## Resumen

Una plantilla de servicio es un proyecto de ejemplo ejecutable que copias para crear un servicio nuevo. Ya incluye la estructura de directorios, los scripts de compilación, la configuración de pruebas, la definición del contenedor, el pipeline de despliegue y una dependencia de tu [Chasis de microservicios](../chasis-de-microservicios/), así que el servicio nuevo compila, pasa su pipeline y se despliega desde el primer día. Reemplazas la lógica de negocio de muestra con la tuya y conservas todo lo demás.

## También conocido como

Andamiaje de servicio (Service Scaffold), plantilla de proyecto (Project Template), plantilla inicial (Starter Template). Los portales internos para personas desarrolladoras a menudo presentan las plantillas como el punto de entrada a un «camino dorado».

## Intención

Eliminar los días de trabajo de configuración que vienen antes de la primera línea de lógica de negocio en un servicio nuevo, y hacer que cada servicio nuevo empiece consistente con los estándares actuales de la organización.

## Problema

Un equipo en una empresa de logística necesita un nuevo servicio de Precios de Rutas. Antes de poder escribir código de precios, alguien debe crear un repositorio, elegir una estructura de directorios, configurar el compilador de TypeScript y el linter, preparar las pruebas unitarias y de contratos, escribir un Dockerfile, crear un pipeline de CI, registrar el servicio en el sistema de despliegue, añadir paneles y alertas, y conectar el registro, las métricas y las revisiones de salud.

La persona ingeniera que hace esto normalmente copia el servicio más reciente en el que trabajó. Ese servicio tiene una imagen base desactualizada, una regla de lint que todos desactivaron, un puerto fijo en el código y un experimento a medio quitar con otro ejecutor de pruebas. Esas rarezas también se copian. Un mes después, el servicio nuevo falla un escaneo de seguridad por la imagen base y sus alertas no se disparan porque los nombres de las métricas difieren de los paneles.

Copiar es el instinto correcto. Copiar un servicio cualquiera es el problema. La organización no tiene un lugar único que diga «así es hoy un servicio nuevo correcto».

## Contexto y fuerzas

- **El trabajo de configuración es grande y repetitivo.** La mayor parte es igual para cada servicio en un lenguaje y un entorno de ejecución dados.
- **Los estándares cambian.** Las imágenes base, los pasos de CI y las reglas de lint se mueven con el tiempo, y los servicios nuevos deberían empezar en la última versión.
- **Los equipos necesitan espacio para divergir.** Una vez que existe un servicio, su equipo es dueño de él y puede cambiar cualquier cosa.
- **El código copiado deriva.** Los cambios a la plantilla no fluyen automáticamente a los servicios creados a partir de ella.
- **Un chasis no puede hacerlo todo.** Los archivos de compilación, los pipelines y la estructura del repositorio no son cosas que pueda aportar una biblioteca de tiempo de ejecución.
- **Pueden admitirse varias pilas tecnológicas.** Una organización políglota necesita una plantilla por pila admitida, cada una con un dueño.

## Solución

Mantén un número pequeño de plantillas de servicio, una por pila admitida, como productos de primera clase. Cada plantilla es un servicio completo y ejecutable con nombres de relleno y un extremo de ejemplo mínimo. Un generador copia la plantilla, sustituye el nombre del servicio, el dueño y parámetros parecidos, y a menudo crea también el repositorio y el pipeline.

Los participantes son:

- **Repositorio de la plantilla**: un servicio funcional por derecho propio, compilado y probado en CI para que nunca se pudra. Contiene marcadores como `{{serviceName}}` en el contenido de los archivos y en las rutas.
- **Generador**: una herramienta de línea de comandos o una acción del portal para personas desarrolladoras que pide los parámetros, los valida, genera la plantilla y (de forma opcional) crea el repositorio, el pipeline y la entrada en el catálogo.
- **Dependencia del chasis**: la plantilla depende del [Chasis de microservicios](../chasis-de-microservicios/) para que los asuntos de tiempo de ejecución sigan mejorando después de la copia.
- **Dueño de la plantilla**: normalmente un equipo de plataforma que mantiene al día la plantilla y publica los cambios.

La distinción clave: una plantilla es código fuente que copias una vez, así que los cambios posteriores a la plantilla no llegan a los servicios existentes. Todo lo que quieras seguir actualizando en toda la flota pertenece al chasis, a una configuración de CI compartida o a una imagen base, no a los archivos de la plantilla.

## Estructura

```mermaid
flowchart LR
    dev[Developer] -->|name, owner, options| gen[Generator]
    tpl[(Template repository<br/>tested in CI)] --> gen
    gen --> repo[(New service repository)]
    gen --> ci[CI pipeline created]
    gen --> cat[Service catalog entry]
    repo -->|depends on| chassis[Microservice chassis package]
    repo -->|first deploy| env[Staging environment]
```

La persona desarrolladora aporta unos cuantos parámetros. El generador lee la plantilla actual, la genera en un repositorio nuevo y registra la infraestructura alrededor. De ahí en adelante, el repositorio nuevo le pertenece al equipo; el único vínculo continuo con la plataforma es mediante dependencias versionadas como el chasis.

## Ejemplo

El generador de abajo genera un directorio de plantilla como un servicio nuevo. Valida el nombre del servicio, sustituye los marcadores en las rutas y el contenido de los archivos, se niega a sobrescribir un directorio existente y se salta los archivos binarios.

```typescript
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export interface TemplateParams {
  serviceName: string;   // kebab-case, for example "route-pricing"
  owningTeam: string;
  description: string;
  port: number;
}

const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".ico", ".woff2"]);

export function validateParams(p: TemplateParams): string[] {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(p.serviceName)) problems.push("serviceName must be kebab-case, 3-41 chars");
  if (!/^[a-z][a-z0-9-]+$/.test(p.owningTeam)) problems.push("owningTeam must be a team slug");
  if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) problems.push("port must be 1024-65535");
  return problems;
}

function placeholders(p: TemplateParams): Record<string, string> {
  const pascal = p.serviceName.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase());
  return {
    serviceName: p.serviceName,
    ServiceName: pascal,
    owningTeam: p.owningTeam,
    description: p.description,
    port: String(p.port),
  };
}

function render(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${match}`);
    return values[key];
  });
}

async function copyTree(from: string, to: string, values: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, render(entry.name, values));
    if (entry.isDirectory()) {
      written.push(...(await copyTree(source, target, values)));
    } else if (BINARY_EXTENSIONS.has(path.extname(entry.name))) {
      await writeFile(target, await readFile(source));
      written.push(target);
    } else {
      await writeFile(target, render(await readFile(source, "utf8"), values));
      written.push(target);
    }
  }
  return written;
}

export async function generateService(templateDir: string, outputRoot: string, params: TemplateParams): Promise<string[]> {
  const problems = validateParams(params);
  if (problems.length > 0) throw new Error(`Invalid parameters: ${problems.join("; ")}`);

  const target = path.join(outputRoot, params.serviceName);
  const exists = await stat(target).then(() => true, () => false);
  if (exists) throw new Error(`${target} already exists; refusing to overwrite`);

  return copyTree(templateDir, target, placeholders(params));
}

// Usage: node generate.js route-pricing pricing-team "Prices delivery routes" 8080
const [serviceName, owningTeam, description, port] = process.argv.slice(2);
const files = await generateService("./templates/typescript-http", "./services", {
  serviceName,
  owningTeam,
  description,
  port: Number(port),
});
console.log(`Created ${files.length} files. Next: git init, push, and open the pipeline.`);
```

Dentro de la plantilla, el punto de entrada es un servicio real con marcadores. Como el propio CI de la plantilla la genera con valores de muestra y ejecuta las pruebas, una plantilla rota se detecta antes de que alguien la copie:

```typescript
// templates/typescript-http/src/main.ts
import { startService, env } from "@acme/service-chassis";

interface {{ServiceName}}Config { port: number }

await startService<{{ServiceName}}Config>({
  name: "{{serviceName}}",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int({{port}}) },
  routes: {
    // Replace this sample route with your own endpoints.
    "GET /hello": async () => ({ status: 200, body: { service: "{{serviceName}}", team: "{{owningTeam}}" } }),
  },
});
```

La plantilla también lleva un Dockerfile, una definición de pipeline que llama a los pasos de CI compartidos de la organización, un descriptor de catálogo que nombra al equipo dueño y paneles iniciales. Nada de eso es TypeScript, pero de todo eso viene el ahorro de tiempo.

## Cuándo usarlo

- Tu organización crea servicios nuevos con regularidad, digamos más de unos cuantos por trimestre.
- Los servicios nuevos deberían cumplir una base (escaneo de seguridad, observabilidad, metadatos de propiedad) desde su primer commit.
- Configurar un servicio nuevo hoy tarda días, o depende de una persona que sabe cómo.
- Ya tienes, o estás construyendo, un [Chasis de microservicios](../chasis-de-microservicios/) y quieres que los servicios nuevos empiecen sobre él.
- Quieres guiar a los equipos hacia una pila admitida sin prohibir las alternativas, la idea detrás de un [Camino dorado](../camino-dorado/).

## Cuándo no usarlo

- Creas un servicio nuevo una vez al año. Escribe una buena lista de verificación en su lugar.
- La mayor parte de lo que quieres compartir necesita mantenerse al día en los servicios existentes. Ponlo en un chasis, un pipeline compartido o una imagen base; una plantilla solo ayuda en el momento de la creación.
- Nadie será dueño de la plantilla. Una plantilla sin mantenimiento es peor que ninguna, porque difunde prácticas desactualizadas con un sello oficial.
- Tus servicios difieren tanto (procesadores de flujos, procesos por lotes, APIs web) que una sola plantilla sería sobre todo cosas por borrar. Ofrece varias plantillas acotadas o ninguna.
- La plantilla es un vehículo para imponer un framework con el que los equipos no han estado de acuerdo. Obtendrás bifurcaciones y resentimiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servicios nuevos arrancan en minutos con un pipeline funcional | Los archivos copiados derivan de la plantilla justo después de generarse |
| Cada servicio nuevo empieza con los estándares actuales | La plantilla debe mantenerse y probarse como un producto |
| Codifica las convenciones para que los equipos no tengan que redescubrirlas | Una plantilla por pila multiplica el mantenimiento |
| Baja la barrera para separar un servicio nuevo | Puede animar a crear servicios que debieron ser módulos |
| Los equipos son dueños del resultado y pueden cambiar cualquier cosa | Las correcciones a los archivos de la plantilla deben llevarse a mano a los servicios antiguos |

La tensión central está entre un buen comienzo y la alineación continua. Una plantilla le da a cada servicio nuevo un primer día correcto, y luego lo suelta: desde el momento de la copia, el servicio y la plantilla evolucionan por separado. Eso es una ventaja, ya que los equipos necesitan propiedad, pero significa que una plantilla por sí sola no puede mantener consistente una flota. Combínala con dependencias que puedan actualizarse (el chasis, los pasos de CI compartidos, las imágenes base) y mantén la parte copiada lo más delgada posible.

## Notas de implementación

- **Prueba la plantilla.** Genérala con parámetros de muestra en CI, compílala, ejecuta sus pruebas e idealmente despliégala a un sandbox. Una plantilla que solo compila en los portátiles del equipo de plataforma se abandonará en cuestión de meses.
- **Minimiza la lógica copiada.** Prefiere una referencia de una línea a los pasos de CI compartidos en lugar de un archivo de pipeline de 200 líneas que derivará.
- **Valida los parámetros.** Los nombres de los servicios se vuelven nombres DNS, nombres de paquetes y prefijos de métricas; rechaza cualquier cosa que rompa alguno de ellos.
- **Genera también lo que rodea al servicio.** Crear el repositorio, el pipeline y la entrada en el catálogo en la misma acción elimina los pasos manuales más propensos a errores.
- **Ofrece actualizaciones, con cuidado.** Herramientas como Cruft (construida sobre Cookiecutter) pueden aplicar los cambios de la plantilla a proyectos existentes como parches. Trata esto como una comodidad, no como una garantía de alineación.
- **No lo confundas con el patrón de la Banda de los Cuatro.** Una plantilla de servicio es un esqueleto de proyecto. El [Método plantilla](../método-plantilla/) es un patrón orientado a objetos para variar los pasos de un algoritmo y no tiene relación.
- **Apóyate en la [Convención sobre configuración](../convención-sobre-configuración/).** Cuantos menos archivos necesite la plantilla, menos hay que pueda derivar.

## Usos conocidos

- Backstage, el portal para personas desarrolladoras construido originalmente en Spotify, ofrece Software Templates que crean el andamiaje de repositorios y los registran en su catálogo. Spotify las describe como el inicio de sus caminos dorados.
- Spring Initializr (start.spring.io) genera esqueletos de proyectos de Spring Boot con las dependencias elegidas.
- Cookiecutter y Yeoman son generadores de proyectos de propósito general muy usados que generan directorios de plantillas.

## Patrones relacionados

- [Chasis de microservicios](../chasis-de-microservicios/): la dependencia que extrae una plantilla; el chasis sigue siendo actualizable mientras que la plantilla se copia una sola vez.
- [Camino dorado](../camino-dorado/): la ruta admitida y pavimentada a través de herramientas y prácticas; las plantillas normalmente son su punto de entrada.
- [Convención sobre configuración](../convención-sobre-configuración/): reduce cuánto debe detallar una plantilla.
- [Configuración externalizada](../configuración-externalizada/): las plantillas deberían conectar la configuración desde el entorno desde el primer día.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): un extremo de salud funcional es parte de la base de una buena plantilla.
- [Servicio por equipo](../servicio-por-equipo/) y [Arquitectura de microservicios](../arquitectura-de-microservicios/): el contexto organizacional y arquitectónico que hace la creación de servicios lo bastante frecuente como para hacer una plantilla.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Service Template», microservices.io. <https://microservices.io/patterns/service-template.html>
- Chris Richardson, «Pattern: Microservice chassis», microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018. <https://www.manning.com/books/microservices-patterns>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly, 2021.
- ThoughtWorks, «Tailored service templates», Technology Radar. <https://www.thoughtworks.com/radar/techniques/tailored-service-templates>
- Spotify Engineering, «How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem», 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Documentación de Backstage, «Software Templates». <https://backstage.io/docs/features/software-templates/>
- Documentación de Cookiecutter. <https://cookiecutter.readthedocs.io/>
- Spring Initializr. <https://start.spring.io/>
