---
title: Configuración externalizada
slug: configuración-externalizada
category: cloud
kind: pattern
summary: Guarda fuera del artefacto desplegable los ajustes que varían entre entornos o cambian en tiempo de ejecución, y haz que la aplicación los lea de su entorno o de un almacén de configuración.
aliases:
  - Almacén de configuración externo
  - Servidor de configuración
  - Configuración centralizada
  - Externalized Configuration
  - External Configuration Store
  - Configuration server
  - Centralized configuration
tags:
  - configuration
  - deployment
  - microservices
  - operations
related:
  - aplicación-de-doce-factores
  - gestión-de-secretos
  - interruptor-de-funcionalidades
  - compila-una-vez-despliega-muchas
  - falla-rápido
  - configurador-de-componentes
  - infraestructura-inmutable
  - convención-sobre-configuración
---
# Configuración externalizada

## Resumen

La configuración externalizada saca del código y del artefacto de compilación ajustes como los extremos de las bases de datos, las referencias a credenciales, los tiempos de espera, los límites y los interruptores de funcionalidades. La aplicación los lee al arrancar, o en tiempo de ejecución, de su entorno o de un almacén de configuración dedicado. Así, un mismo artefacto puede ejecutarse sin cambios en desarrollo, staging y producción, y las personas operadoras pueden cambiar el comportamiento sin recompilar.

## También conocido como

Almacén de configuración externo (External Configuration Store, el nombre en los patrones de diseño en la nube de Microsoft), servidor de configuración, configuración centralizada.

## Intención

Separar lo que hace la aplicación de dónde y cómo está configurada para ejecutarse, para que la misma compilación pueda promoverse entre entornos, los ajustes puedan cambiarse y auditarse sin volver a desplegar el código, y muchas instancias o servicios puedan compartir una sola fuente de configuración consistente.

## Problema

Un equipo de pagos opera un servicio de reembolsos en tres entornos. La URL de la base de datos, el extremo del proveedor de pagos, los límites de reintentos y el importe máximo de reembolso sin aprobación de un gerente viven en un archivo `config.production.json` que va empaquetado dentro de la imagen del contenedor. Staging tiene su propio archivo, y cada persona desarrolladora conserva uno local que está más o menos sincronizado.

Los problemas llegan puntualmente. Un proveedor rota su extremo, y el equipo debe recompilar y volver a desplegar cada servicio que habla con él, durante un congelamiento de cambios. Alguien compila por accidente la imagen de staging con el archivo de producción, y staging envía reembolsos de prueba al proveedor real. El departamento de finanzas quiere bajar el umbral de aprobación de 500 a 250 durante un pico de fraude, hoy, y le dicen que necesita una publicación. Y cuando doce instancias se ejecutan detrás de un balanceador de carga, no hay una forma fácil de asegurarse de que todas usan el mismo umbral, porque dos de ellas se arrancaron desde una imagen más antigua.

Los ajustes no son realmente parte del código. Describen el entorno en el que se ejecuta el código, y cambian en otro calendario, decidido por otras personas.

## Contexto y fuerzas

- **Compila una vez, despliega muchas.** El artefacto que probaste debería ser exactamente el artefacto que ejecutas en producción; recompilar por entorno anula eso. Consulta [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/).
- **Ritmos de cambio distintos.** El código cambia con las publicaciones; los extremos, los límites y los interruptores cambian con la operación y las decisiones de negocio.
- **Consistencia entre instancias.** Muchas instancias y servicios deberían coincidir en los ajustes compartidos.
- **Seguridad.** Un valor de configuración malo puede tumbar producción con la misma certeza que un despliegue malo, y más rápido, porque a menudo se salta la revisión y las pruebas.
- **Secretos.** Algunos ajustes son credenciales, que necesitan un almacenamiento, un control de acceso y una rotación más estrictos que los ajustes ordinarios.
- **Disponibilidad.** Si la configuración viene de un almacén remoto, el almacén se vuelve una dependencia del arranque y quizá de cada solicitud.
- **Auditabilidad.** La gente quiere saber quién cambió qué valor, cuándo y por qué.

## Solución

Trata la configuración como una entrada que proporciona el entorno, nunca como algo compilado dentro. Microservices.io lo describe como externalizar toda la configuración para que el servicio la lea al arrancar desde una fuente externa. El External Configuration Store de Microsoft va más lejos: mueve la configuración a un almacén compartido y centralizado que leen varias aplicaciones, con versionado y notificación de cambios.

Hay dos modelos principales de entrega, y muchos sistemas usan ambos:

- **Empuje (proporcionada por el entorno).** La plataforma de despliegue inyecta los ajustes como [variables de entorno](https://en.wikipedia.org/wiki/Environment_variable), archivos montados o argumentos de línea de comandos. La metodología de la [Aplicación de doce factores](../aplicación-de-doce-factores/) recomienda las variables de entorno. Los ConfigMaps y Secrets de Kubernetes funcionan así.
- **Jalón (servicio de configuración).** La aplicación obtiene los ajustes de un servidor o almacén de configuración al arrancar y, de forma opcional, sondea o se suscribe a los cambios. Spring Cloud Config, Azure App Configuration, AWS AppConfig, el almacén clave-valor de Consul y etcd son ejemplos.

Los participantes son:

- **Aplicación**: declara los ajustes que necesita como un esquema tipado y los lee mediante un solo componente de configuración, nunca de forma improvisada desde el entorno.
- **Fuentes de configuración**: valores por defecto en el código, variables de entorno o archivos, y un almacén remoto, en capas con una precedencia definida.
- **Almacén de configuración**: un almacén de ajustes externo, versionado y con control de acceso, a menudo con etiquetas por entorno e historial de cambios.
- **Almacén de secretos**: un sistema separado para las credenciales; la configuración guarda solo referencias a los secretos. Consulta [Gestión de secretos](../gestión-de-secretos/).
- **Cargador y validador**: combina las fuentes, valida el resultado y se niega a arrancar con una configuración inválida, como en [Falla rápido](../falla-rápido/).
- **Escucha de cambios** (opcional): aplica los cambios seguros en tiempo de ejecución sin reiniciar, conservando los últimos valores buenos conocidos si el almacén no es alcanzable.

La configuración externalizada trata de *dónde viven los ajustes*. El [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) es un uso de la configuración para cambiar entre caminos de código, a menudo entregado mediante el mismo almacén. [Convención sobre configuración](../convención-sobre-configuración/) trata de necesitar menos ajustes desde el principio.

## Estructura

```mermaid
flowchart LR
    subgraph Build
        IMG["One container image"]
    end
    subgraph Environments
        DEV["Dev env vars"]
        PROD["Prod env vars"]
    end
    STORE[("Configuration store (versioned, labeled)")]
    SECRETS[("Secret store")]
    IMG --> APP1["Instance in staging"]
    IMG --> APP2["Instances in production"]
    DEV --> APP1
    PROD --> APP2
    STORE -->|"startup load + change polling"| APP2
    STORE --> APP1
    SECRETS -->|"resolved references"| APP2
```

La misma imagen se ejecuta en todos lados. Cada entorno inyecta un pequeño conjunto de valores de arranque (qué almacén leer, qué etiqueta, la identidad de la instancia). La aplicación carga su configuración completa desde el almacén usando esa identidad, resuelve las referencias a secretos desde el almacén de secretos, lo valida todo y arranca. En producción sondea el almacén en busca de cambios a los ajustes que están marcados como seguros de cambiar en tiempo de ejecución.

## Ejemplo

Este cargador apila en capas los valores por defecto, las variables de entorno y un almacén remoto; valida el resultado en un objeto tipado y congelado; falla rápido al arrancar; y refresca los ajustes dinámicos en segundo plano mientras conserva la última instantánea buena conocida.

```typescript
interface RefundServiceConfig {
  databaseUrl: string;
  provider: { baseUrl: string; timeoutMs: number; maxRetries: number };
  refunds: { approvalThresholdCents: number; dailyLimitCents: number };
  features: { instantRefunds: boolean };
}

type FlatConfig = Record<string, string>;

class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n  ${problems.join("\n  ")}`);
    this.name = "ConfigError";
  }
}

const defaults: FlatConfig = {
  "provider.timeoutMs": "2000",
  "provider.maxRetries": "2",
  "features.instantRefunds": "false",
};

// REFUNDS__PROVIDER__TIMEOUT_MS=3000 becomes "provider.timeoutMs".
function fromEnvironment(env: Record<string, string | undefined>, prefix = "REFUNDS__"): FlatConfig {
  const result: FlatConfig = {};
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith(prefix) || value === undefined) continue;
    const key = name
      .slice(prefix.length)
      .split("__")
      .map((part) => part.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()))
      .join(".");
    result[key] = value;
  }
  return result;
}

function parse(flat: FlatConfig): RefundServiceConfig {
  const problems: string[] = [];
  const str = (key: string): string => {
    const v = flat[key];
    if (!v) problems.push(`${key} is required`);
    return v ?? "";
  };
  const int = (key: string, min: number, max: number): number => {
    const n = Number(flat[key]);
    if (!Number.isInteger(n) || n < min || n > max) problems.push(`${key} must be an integer in [${min}, ${max}], got "${flat[key]}"`);
    return n;
  };
  const bool = (key: string): boolean => {
    if (!["true", "false"].includes(flat[key] ?? "")) problems.push(`${key} must be true or false`);
    return flat[key] === "true";
  };

  const config: RefundServiceConfig = {
    databaseUrl: str("databaseUrl"),
    provider: { baseUrl: str("provider.baseUrl"), timeoutMs: int("provider.timeoutMs", 100, 30_000), maxRetries: int("provider.maxRetries", 0, 5) },
    refunds: {
      approvalThresholdCents: int("refunds.approvalThresholdCents", 0, 10_000_000),
      dailyLimitCents: int("refunds.dailyLimitCents", 0, 1_000_000_000),
    },
    features: { instantRefunds: bool("features.instantRefunds") },
  };
  if (config.refunds.approvalThresholdCents > config.refunds.dailyLimitCents) {
    problems.push("refunds.approvalThresholdCents cannot exceed refunds.dailyLimitCents");
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config);
}

interface ConfigStoreClient {
  // Returns undefined when nothing changed since the given ETag.
  fetch(label: string, etag?: string): Promise<{ values: FlatConfig; etag: string } | undefined>;
}

class ConfigProvider {
  private current!: RefundServiceConfig;
  private etag?: string;
  private remote: FlatConfig = {};
  private readonly listeners: ((next: RefundServiceConfig, prev: RefundServiceConfig) => void)[] = [];

  constructor(
    private readonly store: ConfigStoreClient,
    private readonly label: string,
    private readonly env: Record<string, string | undefined>,
  ) {}

  // Precedence: defaults < remote store < environment (so operators can override in an emergency).
  private build(): RefundServiceConfig {
    return parse({ ...defaults, ...this.remote, ...fromEnvironment(this.env) });
  }

  async load(): Promise<RefundServiceConfig> {
    const result = await this.store.fetch(this.label);
    if (!result) throw new Error(`Configuration label "${this.label}" not found`);
    this.remote = result.values;
    this.etag = result.etag;
    this.current = this.build(); // throws ConfigError: the process should exit
    return this.current;
  }

  get(): RefundServiceConfig {
    return this.current;
  }

  onChange(listener: (next: RefundServiceConfig, prev: RefundServiceConfig) => void): void {
    this.listeners.push(listener);
  }

  startPolling(intervalMs: number): () => void {
    const timer = setInterval(async () => {
      try {
        const result = await this.store.fetch(this.label, this.etag);
        if (!result) return;
        const previousRemote = this.remote;
        this.remote = result.values;
        let next: RefundServiceConfig;
        try {
          next = this.build();
        } catch (error) {
          this.remote = previousRemote; // keep last known good
          console.error("Rejected configuration update", (error as ConfigError).problems);
          return;
        }
        const prev = this.current;
        this.current = next;
        this.etag = result.etag;
        this.listeners.forEach((l) => l(next, prev));
      } catch (error) {
        console.warn("Configuration store unreachable; keeping current values", error);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

El uso lee la configuración mediante el proveedor cada vez que se toma una decisión, así que los cambios en tiempo de ejecución surten efecto sin reiniciar. Los ajustes que no pueden cambiar de forma segura en tiempo de ejecución, como la URL de la base de datos, se leen una sola vez.

```typescript
declare const storeClient: ConfigStoreClient;
declare function connectDatabase(url: string): Promise<unknown>;
declare const env: Record<string, string | undefined>; // process.env in Node

const config = new ConfigProvider(storeClient, env.CONFIG_LABEL ?? "production", env);

try {
  const initial = await config.load();
  await connectDatabase(initial.databaseUrl); // startup-only setting
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  throw error; // let the orchestrator restart us; never run on half-valid configuration
}

config.onChange((next, prev) => {
  if (next.databaseUrl !== prev.databaseUrl) {
    console.warn("databaseUrl changed in the store; it takes effect on the next restart");
  }
});
const stopPolling = config.startPolling(30_000);

function requiresApproval(amountCents: number): boolean {
  return amountCents > config.get().refunds.approvalThresholdCents; // dynamic setting
}
```

Cuando finanzas baja el umbral a 25 000 centavos en el almacén de configuración, cada instancia lo recoge en menos de treinta segundos. Si alguien escribe «25k» por error, la actualización se rechaza, se registra un error y las instancias conservan el valor anterior en lugar de caerse o aprobarlo todo.

## Cuándo usarlo

- La misma compilación se ejecuta en varios entornos, regiones o tenants que solo difieren en los ajustes.
- Los ajustes cambian en otro calendario, o tienen otros dueños, que el código.
- Muchas instancias o servicios deben compartir ajustes consistentes, como extremos o límites.
- Quieres un rastro de auditoría y la posibilidad de revertir los cambios de configuración.
- Las personas operadoras necesitan ajustar el comportamiento rápido (estrangulamientos, umbrales, interruptores de apagado) sin una publicación.
- Operas contenedores o funciones serverless, donde meter los ajustes dentro de la imagen o el paquete va contra el modelo de la plataforma.

## Cuándo no usarlo

- Para valores que en realidad son parte de la lógica del programa y deberían cambiar solo con revisión de código y pruebas, como constantes de algoritmos o reglas de negocio que igualmente necesitan cambios de código. Externalizarlos esconde los cambios de la revisión.
- Para secretos guardados en configuración simple. Guarda las credenciales en un almacén de secretos dedicado y haz referencia a ellas; consulta [Gestión de secretos](../gestión-de-secretos/).
- Para una herramienta pequeña o un script de un solo entorno, donde un archivo local es más simple y un almacén remoto es una dependencia nueva.
- Cuando no hay validación ni control de cambios sobre el almacén. Un almacén central sin validar permite que un error de dedo rompa todos los servicios a la vez.
- Para datos de negocio por solicitud. La configuración es para los ajustes, no para los registros de tenants ni las listas de precios que pertenecen a una base de datos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un artefacto promovido a través de todos los entornos | La configuración se vuelve algo desplegable que puede romper producción |
| Cambiar ajustes sin recompilar ni volver a desplegar | Un almacén remoto es otra dependencia para el arranque y la disponibilidad |
| Valores consistentes entre instancias y servicios | Los cambios en tiempo de ejecución son más difíciles de probar que los cambios de código |
| Auditoría, versionado y reversión centrales | El comportamiento ahora depende de valores que no son visibles en el código fuente |
| Separación limpia entre el código y el entorno | La recarga dinámica agrega preguntas de concurrencia y consistencia |
| Permite controles operativos de emergencia | Proliferación: cientos de ajustes que nadie se atreve a quitar |

La tensión central es la flexibilidad contra la seguridad. Cada ajuste que externalizas es un control que puedes mover rápido, y también una forma de romper cosas rápido sin las protecciones de la revisión de código, las pruebas y el despliegue por etapas. Trata los cambios de configuración con la misma disciplina que el código: esquemas tipados, validación al cargar, revisión de los cambios de producción, despliegue por etapas de los valores arriesgados y una forma rápida de volver a la versión anterior.

## Notas de implementación

- **Valida en el borde.** Analiza la configuración en un objeto tipado una sola vez, rechaza los valores inválidos y falla al arrancar en lugar de en la primera solicitud que use un valor malo.
- **Separa los secretos.** Guarda en la configuración las referencias a los secretos (una ruta del vault o un nombre de secreto) y resuélvelas mediante un almacén de secretos con su propia política de acceso y rotación.
- **Decide qué ajustes son dinámicos.** Marca los ajustes como solo de arranque o recargables. Recargar una cadena de conexión con tráfico en vivo es una operación muy distinta de cambiar un umbral.
- **Conserva lo último bueno conocido.** Si el almacén no es alcanzable o devuelve datos inválidos, sigue ejecutándote con los valores actuales. Guarda en caché local la última instantánea buena para que las instancias puedan reiniciarse durante una caída del almacén.
- **Define la precedencia de forma explícita.** Un orden común es: valores por defecto, luego el almacén compartido, luego el almacén específico del entorno, luego las variables de entorno. Documéntalo y registra al arrancar la fuente de cada valor (sin registrar los valores secretos).
- **Versiona y etiqueta.** Usa etiquetas o espacios de nombres por entorno y por aplicación, conserva el historial y vincula las publicaciones con versiones de la configuración cuando deban cambiar juntas.
- **Despliega gradualmente los cambios arriesgados.** Algunos almacenes admiten el despliegue por etapas de la configuración con reversión automática ante alarmas; AWS AppConfig es un ejemplo.
- **Prueba la configuración.** Ejecuta la misma validación en el pipeline contra la configuración de cada entorno, para que un valor malo se detecte antes de llegar al almacén.

## Usos conocidos

- La metodología Twelve-Factor App prescribe guardar la configuración en el entorno, separada del código.
- Los ConfigMaps y Secrets de Kubernetes inyectan ajustes en los pods como variables de entorno o archivos montados.
- Spring Cloud Config proporciona un servidor de configuración respaldado por Git u otros almacenes, con refresco del lado del cliente.
- Azure App Configuration y AWS AppConfig son almacenes de configuración gestionados con etiquetas, historial y feature flags.
- El almacén clave-valor de HashiCorp Consul y etcd se usan con frecuencia como backends de configuración con soporte para vigilar cambios.

## Patrones relacionados

- [Aplicación de doce factores](../aplicación-de-doce-factores/): su tercer factor, «Config», es el enunciado más citado de este patrón.
- [Gestión de secretos](../gestión-de-secretos/): gestiona el subconjunto de la configuración que debe mantenerse confidencial y rotarse.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): usa ajustes externalizados para cambiar el comportamiento en tiempo de ejecución.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): depende de que la configuración esté fuera del artefacto.
- [Falla rápido](../falla-rápido/): niégate a arrancar con una configuración inválida.
- [Configurador de componentes](../configurador-de-componentes/): reconfigura componentes en tiempo de ejecución, un pariente más antiguo, a nivel de objetos, de la configuración dinámica.
- [Infraestructura inmutable](../infraestructura-inmutable/): fija el artefacto y el servidor, lo que empuja todo lo variable a la configuración.
- [Convención sobre configuración](../convención-sobre-configuración/): reduce cuánta configuración necesitas en total.

## Referencias y lecturas adicionales

- Microsoft, «External Configuration Store pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Chris Richardson, «Pattern: Externalized configuration», microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 11, «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 2, «Configuration Management».
- Microsoft, «What is Azure App Configuration?». <https://learn.microsoft.com/en-us/azure/azure-app-configuration/overview>
- AWS, «What is AWS AppConfig?», AWS AppConfig User Guide. <https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html>
- Spring, documentación de referencia de «Spring Cloud Config». <https://docs.spring.io/spring-cloud-config/reference/>
- Documentación de Kubernetes, «ConfigMaps». <https://kubernetes.io/docs/concepts/configuration/configmap/>
