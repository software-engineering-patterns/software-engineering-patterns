---
title: Infraestructura inmutable
slug: infraestructura-inmutable
category: devops
kind: pattern
summary: Nunca cambies un servidor en ejecución; construye una imagen nueva y probada para cada cambio y reemplaza los servidores antiguos con servidores arrancados a partir de ella.
aliases:
  - Servidor inmutable
  - Despliegue inmutable
  - Immutable Infrastructure
  - Immutable Server
  - Immutable Deployment
tags:
  - devops
  - deployment
  - cloud
  - reliability
related:
  - infraestructura-como-código
  - servidor-fénix
  - compila-una-vez-despliega-muchas
  - despliegue-azul-verde
  - despliegue-gradual
  - servidor-copo-de-nieve
  - objeto-inmutable
  - gitops
---
# Infraestructura inmutable

## Resumen

Con la infraestructura inmutable, un servidor nunca se modifica después de arrancar. Cada cambio, ya sea una versión nueva de la aplicación, un parche del sistema operativo o un ajuste de configuración, produce una imagen de máquina nueva que se prueba y después se despliega arrancando servidores frescos y destruyendo los antiguos. El contenido de un servidor en ejecución es exactamente lo que dice su imagen, durante toda su vida.

## También conocido como

Servidor inmutable (Immutable Server), el nombre que Kief Morris usó en martinfowler.com en 2013 (atribuyéndole a Ben Butler-Cole haberlo acuñado). También despliegue inmutable (Immutable Deployment) y, en el contexto de los contenedores, simplemente «reconstruye la imagen, vuelve a desplegar el pod».

## Intención

Eliminar la deriva de configuración y los cambios en el lugar sin probar haciendo de la imagen del servidor la unidad de cambio, para que lo que se ejecuta en producción sea exactamente lo que se construyó y se probó.

## Problema

Un equipo de pagos opera veinte máquinas virtuales detrás de un balanceador de carga. Los despliegues usan una herramienta de gestión de configuración que se conecta a cada máquina, actualiza los paquetes, copia el build nuevo de la aplicación y reinicia el servicio. La mayoría de los días eso funciona.

Después, un martes, el espejo de paquetes se queda sin tiempo a mitad de la ejecución. Doce máquinas tienen la biblioteca nueva de OpenSSL y ocho tienen la antigua. Tres de las doce no lograron reiniciar el servicio porque el script de postinstalación de una dependencia pidió una entrada. La herramienta informa de un éxito parcial. Durante la hora siguiente, la flota es una mezcla de versiones que ningún entorno de pruebas ejecutó nunca, y los clientes ven errores intermitentes en el handshake de TLS que solo pasan en ciertos hosts.

Incluso en los días buenos, cada máquina es sutilmente distinta. Cada una ha ejecutado una secuencia distinta de actualizaciones, tiene un conjunto distinto de archivos sobrantes en `/tmp` y tiene un directorio de logs de un tamaño distinto. Una vez, un ingeniero resolvió un incidente de disco lleno borrando archivos en dos hosts y ajustando un parámetro del kernel en uno. Nada de eso está en el código de configuración. Con los meses, la flota deriva hacia un conjunto de [servidores copo de nieve](../servidor-copo-de-nieve/), y las actualizaciones en el lugar se vuelven más arriesgadas justamente porque nadie conoce el estado inicial sobre el que se aplican.

## Contexto y fuerzas

- **El cambio en el lugar parte de un estado desconocido.** Un script de actualización se prueba contra una máquina limpia y después se ejecuta contra una con meses de historia.
- **El fallo parcial es el caso difícil.** Una actualización que falla a mitad de camino deja una máquina en un estado que no es ni el antiguo ni el nuevo.
- **Aprovisionar es barato y rápido.** En las plataformas de nube y en los orquestadores de contenedores, arrancar una instancia nueva lleva de segundos a minutos.
- **Revertir debería ser trivial.** Deshacer un cambio en el lugar significa ejecutar otro cambio en el lugar; deshacer un reemplazo significa apuntar a la imagen anterior.
- **Algunas cosas deben persistir.** Las bases de datos, los archivos subidos y los logs sobreviven a cualquier servidor.
- **Los hábitos de depuración se resisten.** Los equipos de ingeniería están acostumbrados a entrar y arreglar las cosas en vivo, y una caída a las 3:00 hace que eso sea tentador.

## Solución

Trata la imagen del servidor como un artefacto de build. Cuando algo de un servidor necesite cambiar, cambia su definición, construye una imagen nueva desde cero, prueba esa imagen y despliégala arrancando instancias nuevas y retirando las antiguas. Los servidores en ejecución no reciben actualizaciones de paquetes, ni envíos de configuración, ni ediciones a mano. Si algo está mal, corriges la definición y despliegas otra imagen.

Esto obliga a separar limpiamente lo que un servidor *es* de lo que *guarda*. Cualquier cosa que deba sobrevivir al reemplazo (datos de la aplicación, archivos subidos por las personas usuarias, logs, métricas) va a servicios externos: bases de datos gestionadas, almacenamiento de objetos, agregación de logs. Cualquier cosa que difiera según el entorno se inyecta al arrancar mediante [Configuración externalizada](../configuración-externalizada/), para que la misma imagen se ejecute en todas partes, como lo exige [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/). El servidor mismo pasa a ser desechable.

Los participantes son:

- **Definición de la imagen**: código que describe cómo construir la imagen (una plantilla de Packer, un Dockerfile, una receta de un constructor de imágenes), guardado bajo control de versiones.
- **Constructor de imágenes**: produce una imagen versionada e identificada de forma única (un ID de imagen de máquina o un digest de imagen de contenedor).
- **Registro de imágenes**: guarda las imágenes y sus resultados de pruebas, para que el despliegue pueda rechazar cualquier cosa sin probar.
- **Gestor de la flota**: un grupo de escalado automático, un grupo de instancias gestionado o un orquestador de contenedores que arranca instancias a partir de una imagen dada.
- **Controlador del despliegue**: arranca instancias nuevas, espera a que estén sanas, mueve el tráfico y termina las instancias antiguas.
- **Almacenes de estado externos**: bases de datos, almacenamiento de objetos y pipelines de logs que sobreviven a las instancias.

## Estructura

```mermaid
flowchart LR
    Def[Image definition in Git] --> Build[Image builder]
    Build --> Img[Image v42]
    Img --> Test[Automated tests]
    Test -->|passed| Reg[(Image registry)]
    Reg --> Roll[Rollout controller]
    Roll -->|start| New[Instances from v42]
    Roll -->|drain and terminate| Old[Instances from v41]
    LB[Load balancer] --> New
    New --> Data[(External data stores)]
    Old --> Data
```

Un cambio en la definición de la imagen dispara un build. La imagen resultante se prueba y se registra en el registro. El controlador del despliegue lanza instancias a partir de la imagen nueva, espera a que pasen las verificaciones de salud, les mueve el tráfico y después drena y termina las instancias de la imagen antigua. Los datos viven fuera de las instancias, así que ninguna generación es dueña de ellos. Revertir significa ejecutar el mismo despliegue con el ID de la imagen anterior.

## Ejemplo

La infraestructura misma (los builds de imágenes, los grupos de escalado automático) se configura con herramientas como Packer y una definición de [Infraestructura como código](../infraestructura-como-código/). El TypeScript de abajo es el controlador del despliegue que ejecuta un trabajo de despliegue. Rechaza las imágenes sin probar, reemplaza una flota sin modificar ninguna instancia en ejecución y revierte simplemente no completando el cambio.

```typescript
export interface ImageRecord {
  imageId: string;          // for example "ami-0a1b2c3d" or "sha256:..."
  sourceCommit: string;
  builtAt: Date;
  testsPassed: boolean;
}

export interface InstanceGroup {
  groupId: string;
  imageId: string;
  instanceIds: string[];
}

export interface ImageRegistry {
  find(imageId: string): Promise<ImageRecord | undefined>;
}

export interface Fleet {
  current(service: string): Promise<InstanceGroup | undefined>;
  launchGroup(service: string, imageId: string, size: number): Promise<InstanceGroup>;
  waitUntilHealthy(group: InstanceGroup, timeoutMs: number): Promise<boolean>;
  routeTraffic(service: string, groupId: string): Promise<void>;
  drainAndTerminate(group: InstanceGroup): Promise<void>;
}

export class UntestedImageError extends Error {
  constructor(imageId: string) {
    super(`Image ${imageId} has no passing test record; refusing to deploy`);
    this.name = "UntestedImageError";
  }
}

export type RolloutResult =
  | { outcome: "replaced"; previousImageId?: string; newGroupId: string }
  | { outcome: "unchanged"; reason: string }
  | { outcome: "aborted"; reason: string };

export async function rollOut(
  service: string,
  imageId: string,
  size: number,
  deps: { registry: ImageRegistry; fleet: Fleet; log: (msg: string) => void },
): Promise<RolloutResult> {
  const { registry, fleet, log } = deps;

  const image = await registry.find(imageId);
  if (!image?.testsPassed) throw new UntestedImageError(imageId);

  const old = await fleet.current(service);
  if (old?.imageId === imageId) return { outcome: "unchanged", reason: "already running this image" };

  // Never touch the old instances: build a complete new generation beside them.
  const next = await fleet.launchGroup(service, imageId, size);
  log(`${service}: launched ${next.instanceIds.length} instances from ${imageId}`);

  const healthy = await fleet.waitUntilHealthy(next, 10 * 60_000);
  if (!healthy) {
    // The old generation is still serving; discarding the new one is the rollback.
    await fleet.drainAndTerminate(next);
    return { outcome: "aborted", reason: `${imageId} failed health checks` };
  }

  await fleet.routeTraffic(service, next.groupId);
  log(`${service}: traffic now on ${next.groupId}`);

  if (old) await fleet.drainAndTerminate(old);
  return { outcome: "replaced", previousImageId: old?.imageId, newGroupId: next.groupId };
}
```

Un parche de seguridad usa exactamente el mismo camino que una entrega de funcionalidades. El pipeline reconstruye la imagen con la base parcheada, ejecuta las pruebas y llama al controlador:

```typescript
const result = await rollOut("payments-api", "ami-0f3e9c1d2b7a64e58", 20, {
  registry: imageRegistry,
  fleet: autoscalingFleet,
  log: (msg) => console.info(msg),
});

if (result.outcome === "aborted") {
  await notifyOnCall(`payments-api rollout aborted: ${result.reason}`);
  process.exitCode = 1;
}

declare const imageRegistry: ImageRegistry;
declare const autoscalingFleet: Fleet;
declare function notifyOnCall(message: string): Promise<void>;
```

Fíjate en lo que no está: no hay ningún paso de «actualizar paquete» ni de «copiar archivo» en ningún sitio. Los únicos verbos son lanzar, dirigir y terminar.

## Cuándo usarlo

- Tu plataforma puede arrancar instancias nuevas rápido a partir de imágenes: máquinas virtuales en la nube, contenedores o funciones serverless.
- Operas flotas de servidores de aplicación intercambiables y sin estado detrás de un balanceador de carga.
- Has sufrido despliegues parciales, desfases de versiones entre hosts o diferencias inexplicables entre servidores.
- Quieres que revertir sea rápido y aburrido: volver a desplegar la imagen anterior.
- La seguridad exige un inventario claro de exactamente qué software se ejecuta dónde.

## Cuándo no usarlo

- Para sistemas con estado de una sola instancia, como el primario de una base de datos autogestionada, donde cada reemplazo significa una migración de datos o una conmutación por error. Aplica la inmutabilidad a la capa sin estado y gestiona con cuidado la capa con estado.
- Cuando las imágenes tardan horas en construirse y probarse y necesitas muchas correcciones urgentes al día; arregla primero el pipeline, o la presión por parchear en el lugar va a ganar.
- En hardware físico con un aprovisionamiento lento, donde reemplazar una máquina lleva días. Usa ahí la [Configuration Synchronization](https://martinfowler.com/bliki/ConfigurationSynchronization.html) (sincronización de configuración) y reconstruye de forma periódica.
- Cuando la aplicación guarda estado importante en el disco local y todavía no lo puede externalizar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin deriva: cada instancia coincide exactamente con su imagen | Cada cambio, por pequeño que sea, necesita un build completo de imagen y un despliegue |
| Los fallos parciales dejan a la generación antigua atendiendo | Requiere externalizar todo el estado, los logs y la configuración |
| Revertir es volver a desplegar la imagen anterior | El almacenamiento de imágenes y los pipelines de build cuestan tiempo y dinero |
| Las imágenes son artefactos probados, así que producción ejecuta lo que se probó | La depuración en vivo es más difícil; no puedes simplemente entrar y arreglar |
| Inventario y procedencia claros de qué se ejecuta dónde | Las conexiones de larga vida y las cachés se pierden en cada reemplazo |

La tensión central está entre la velocidad de un arreglo directo y la seguridad de un reemplazo probado. Editar un archivo de configuración en un servidor en ejecución lleva un minuto; construir, probar y desplegar una imagen puede llevar veinte. La infraestructura inmutable apuesta a que el camino de veinte minutos vale la pena cada vez, porque elimina toda una clase de fallos de «funciona en este host pero no en aquel». La apuesta solo compensa si el pipeline de imágenes es rápido y fiable. Si es lento, la gente va a encontrar formas de parchear en el lugar, y vas a tener los costes de ambos enfoques y los beneficios de ninguno.

## Notas de implementación

- **Cierra la puerta.** Desactiva o audita el inicio de sesión interactivo en las instancias de producción. Permite un acceso de emergencia para el diagnóstico, y trata como contaminada cualquier instancia en la que alguien haya entrado: reemplázala después.
- **Haz que las imágenes se construyan rápido.** Organízalas en capas: una imagen base con el sistema operativo y el endurecimiento, reconstruida cada semana; una imagen de la aplicación encima, reconstruida en cada commit.
- **Inyecta la configuración al arrancar.** Las variables de entorno, un servicio de configuración o archivos montados mantienen una sola imagen válida para todos los entornos.
- **Elige una estrategia de despliegue.** El ejemplo intercambia grupos completos, lo que es un [Despliegue azul-verde](../despliegue-azul-verde/). Reemplazar instancias por lotes es un [Despliegue gradual](../despliegue-gradual/). Ambos encajan con la infraestructura inmutable.
- **Envía los logs fuera de la máquina.** Si un log solo existe en una instancia, desaparece con la instancia.
- **Conserva las imágenes antiguas un tiempo.** Retén suficientes imágenes anteriores para poder revertir, y recolecta como basura el resto.
- **No la confundas con el Servidor fénix.** El [Servidor fénix](../servidor-fénix/) reconstruye los servidores de forma programada para borrar la deriva; la infraestructura inmutable prohíbe la deriva desde el principio. Funcionan bien juntos: los servidores inmutables que además se reciclan con regularidad reciben los parches de la imagen base sin esperar una entrega de la aplicación.
- **Primo a nivel de código.** El [Objeto inmutable](../objeto-inmutable/) aplica la misma idea a los valores de un programa: reemplaza, no mutes.

## Usos conocidos

- Los contenedores de Docker desplegados en Kubernetes siguen este modelo de forma predeterminada: un cambio a la imagen de un pod crea pods nuevos y termina los antiguos.
- Netflix construía Amazon Machine Images para cada entrega de aplicación y las desplegaba como grupos de escalado automático nuevos, un enfoque que después quedó plasmado en su plataforma de entrega Spinnaker.
- HashiCorp Packer construye imágenes de máquina para muchas nubes a partir de una sola plantilla.
- La actualización de instancias de AWS EC2 Auto Scaling reemplaza las instancias de un grupo con otras lanzadas a partir de una plantilla de lanzamiento actualizada.
- Los sistemas operativos optimizados para contenedores como Bottlerocket y Flatcar Container Linux se distribuyen como sistemas de solo lectura basados en imágenes, que se actualizan reemplazando la imagen completa.

## Patrones relacionados

- [Infraestructura como código](../infraestructura-como-código/): define las imágenes y las flotas; la inmutabilidad decide que se reemplacen, no que se editen.
- [Servidor fénix](../servidor-fénix/): reconstrucción periódica; complementario a no mutar nunca, y más débil que eso.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la misma disciplina de promoción de artefactos aplicada al build de la aplicación.
- [Despliegue azul-verde](../despliegue-azul-verde/) y [Despliegue gradual](../despliegue-gradual/): estrategias de despliegue para cambiar una generación por la siguiente.
- [Servidor copo de nieve](../servidor-copo-de-nieve/): el antipatrón que esto previene.
- [GitOps](../gitops/): una forma común de declarar qué versión de la imagen debería ejecutarse.
- [Objeto inmutable](../objeto-inmutable/): el mismo principio al nivel de los valores de un programa.

## Referencias y lecturas adicionales

- Kief Morris, «ImmutableServer», martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, «PhoenixServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, «ConfigurationSynchronization», martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020.
- Chad Fowler, «Trash Your Servers and Burn Your Code: Immutable Infrastructure and Disposable Components», entrada de blog, 2013. Uno de los primeros argumentos a favor del enfoque, muy citado.
- Jez Humble y David Farley, *Continuous Delivery*, Addison-Wesley, 2010. <https://martinfowler.com/books/continuousDelivery.html>
- HashiCorp, documentación de Packer. <https://developer.hashicorp.com/packer/docs>
- AWS, «Use an instance refresh to update instances in an Auto Scaling group», Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html>
