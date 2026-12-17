---
title: Mecanismo común mínimo
slug: mecanismo-común-mínimo
category: security
kind: pattern
summary: Minimiza los mecanismos que comparten varias personas usuarias y de los que todas dependen, porque cada mecanismo compartido es un camino por el que se puede filtrar información y un punto único en el que toda persona usuaria debe confiar.
aliases:
  - Minimizar el mecanismo compartido
  - Least Common Mechanism
  - Minimize shared mechanism
tags:
  - saltzer-schroeder
  - isolation
  - multi-tenancy
  - side-channels
related:
  - mamparo
  - vecino-ruidoso
  - arquitectura-sin-nada-compartido
  - caja-de-arena
  - arquitectura-basada-en-celdas
  - economía-de-mecanismos
  - principio-de-mínimo-privilegio
  - defensa-en-profundidad
---
# Mecanismo común mínimo

## Resumen

El mecanismo común mínimo te dice que minimices la maquinaria que comparte más de una persona usuaria y de la que todas dependen. Las cachés compartidas, los buffers compartidos, los directorios temporales compartidos, los pools de workers compartidos y las credenciales compartidas son canales a través de los cuales una persona usuaria puede observar o afectar a otra. Dale a cada persona usuaria, inquilino o dominio de confianza su propia instancia del mecanismo cuando puedas, y diseña con mucho cuidado lo que tenga que seguir compartido.

## También conocido como

Minimizar el mecanismo compartido (Minimize shared mechanism). En la infraestructura moderna, la misma idea aparece como aislamiento de inquilinos, particionado de caché y aislamiento de un proceso por sitio.

## Intención

Reducir el número de caminos por los que un principal puede leer, inferir o perturbar la información de otro principal, y reducir el número de componentes en los que todos los principales deben confiar a la vez.

## Problema

La formulación de Saltzer y Schroeder de 1975 es directa: «Minimiza la cantidad de mecanismo común a más de una persona usuaria y del que dependen todas». Dan dos razones. «Cada mecanismo compartido (sobre todo uno que involucra variables compartidas) representa un posible camino de información entre personas usuarias». Y «cualquier mecanismo que sirve a todas las personas usuarias debe certificarse a satisfacción de cada una de ellas».

Este es su aspecto hoy. Un producto de inteligencia de negocio atiende a cientos de empresas desde un solo servicio de Node.js. Generar informes es lento, así que alguien añade una caché para todo el proceso:

```typescript
const renderCache = new Map<string, RenderedReport>(); // shared by every tenant

async function renderReport(reportId: string): Promise<RenderedReport> {
  const hit = renderCache.get(reportId);
  if (hit) return hit;
  const report = await renderUncached(reportId);
  renderCache.set(reportId, report);
  return report;
}

declare function renderUncached(reportId: string): Promise<RenderedReport>;
```

Los IDs de informe son secuenciales por inquilino, así que el informe 42 del inquilino A y el informe 42 del inquilino B comparten una clave de caché. Un cliente abre su propio informe y ve las cifras de ingresos de un competidor. La corrección parece obvia (poner el ID del inquilino en la clave) y sí detiene la fuga directa, pero la caché sigue siendo compartida. Un inquilino que genera miles de informes desaloja las entradas de todos los demás. Un inquilino curioso puede medir los tiempos de respuesta para saber si un ID de informe dado se vio hace poco en otro sitio, un pequeño [ataque de canal lateral](https://en.wikipedia.org/wiki/Side-channel_attack). Y un solo bug en la construcción de la clave, en cualquier parte del código, reabre la fuga para todos los inquilinos a la vez.

El problema de fondo no es la clave de caché. Es que un mecanismo que guarda los datos de todos, dimensionado según la carga de todos y alcanzable por las solicitudes de todos, está en medio del sistema, y cada inquilino tiene que confiar en cada línea de código que lo toca.

## Contexto y fuerzas

- **Compartir es eficiente.** Una caché, un pool, un proceso usa menos memoria y menos conexiones que cientos.
- **Compartir crea canales.** El estado compartido puede filtrarse directamente por bugs, e indirectamente por tiempos, desalojos, contención y mensajes de error. El nombre clásico es [canal encubierto](https://en.wikipedia.org/wiki/Covert_channel).
- **Los mecanismos compartidos deben satisfacer a todos.** Un componente que usan todos los inquilinos debe ser tan fiable como lo exija el inquilino más exigente, y su fallo los afecta a todos.
- **Los mecanismos separados cuestan más.** Las instancias por inquilino multiplican la memoria, la configuración y el trabajo de operación.
- **Algo de compartición es inevitable.** Vas a compartir un kernel, una red, un motor de base de datos o, como mínimo, el hardware. La pregunta es cuánto y qué partes.
- **Menos mecanismos, y más simples, son más fáciles de revisar.** La [Economía de mecanismos](../economía-de-mecanismos/) empuja hacia un solo componente bien auditado, mientras que el mecanismo común mínimo empuja hacia muchas copias aisladas.

## Solución

Haz un inventario de los mecanismos que cruzan fronteras de confianza: cachés, colas, pools, almacenamiento temporal, workers en segundo plano, variables globales, credenciales compartidas y hardware compartido. Para cada uno, pregúntate si cada principal podría tener su propia instancia. Donde se pueda, dale a cada principal una instancia separada que guarde solo el estado de ese principal, creada bajo demanda y alcanzable solo a través del contexto autenticado de ese principal. Donde no se pueda, haz la parte compartida lo más pequeña y simple posible, mantén los secretos fuera de ella y trátala como un componente de confianza que merece una revisión adicional.

El artículo original daba una preferencia concreta: cuando puedes implementar una función como un procedimiento del supervisor compartido por todas las personas usuarias o como un procedimiento de biblioteca que cada persona usuaria ejecuta como propio, elige la biblioteca. Hoy los equivalentes son estado por inquilino en lugar de estado global, objetos por solicitud en lugar de singletons, y procesos por sitio en lugar de un solo proceso para todo.

Los participantes son:

- **Principal**: una persona usuaria, inquilino, sitio o dominio de confianza cuya información debe mantenerse separada.
- **Mecanismo con alcance**: una instancia de una caché, pool, limitador o clave que atiende exactamente a un principal.
- **Registro de alcances**: un componente compartido, deliberadamente diminuto, que asocia un principal autenticado con sus mecanismos con alcance.
- **Mecanismo compartido residual**: lo que debe seguir siendo común, mantenido al mínimo y tratado como parte de la base de confianza.

Distingue este patrón de sus vecinos. El [Mamparo](../mamparo/) aísla pools de recursos para que un fallo en una parte no agote al resto; su objetivo es la disponibilidad. El mecanismo común mínimo aísla mecanismos para que la información no fluya entre principales; su objetivo es la confidencialidad y la integridad, aunque normalmente obtienes de regalo una disponibilidad al estilo del mamparo. El [Vecino ruidoso](../vecino-ruidoso/) es el antipatrón que ves cuando los inquilinos comparten demasiada capacidad. La [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/) evita compartir entre nodos para escalar, que es un eje distinto de compartir entre personas usuarias.

## Estructura

```mermaid
flowchart LR
    A[Request from tenant A] --> R[Scope registry]
    B[Request from tenant B] --> R
    R --> SA[Scope A: cache, render slots]
    R --> SB[Scope B: cache, render slots]
    SA --> DB[(Report store, queries filtered by tenant)]
    SB --> DB
```

Cada solicitud llega con una identidad de inquilino autenticada. El registro devuelve el alcance propio de ese inquilino, y la solicitud solo puede llegar a la caché y a los espacios de concurrencia de ese alcance. No hay ninguna API para que un alcance nombre a otro. El almacén de informes sigue siendo compartido, así que cada consulta toma el ID del inquilino del contexto autenticado, nunca de la entrada de la persona usuaria, y el almacén sigue siendo un mecanismo compartido residual que merece una revisión cuidadosa.

## Ejemplo

El servicio de informes de abajo reemplaza la caché global con alcances por inquilino. Cada alcance tiene su propia caché acotada y su propio límite de concurrencia, así que un inquilino no puede leer ni desalojar las entradas de otro inquilino, ni dejar sin recursos sus generaciones de informes.

```typescript
export type TenantId = string & { readonly __brand: "TenantId" };

export interface RenderedReport {
  reportId: string;
  html: string;
  renderedAt: Date;
}

class LruCache<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly maxEntries: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key); // refresh recency
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}

class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve)); // slot is handed over on release
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.active--;
  }
}

interface TenantLimits {
  cacheEntries: number;
  concurrentRenders: number;
}

class TenantScope {
  readonly reports: LruCache<string, RenderedReport>;
  readonly renderSlots: Semaphore;

  constructor(readonly tenantId: TenantId, limits: TenantLimits) {
    this.reports = new LruCache(limits.cacheEntries);
    this.renderSlots = new Semaphore(limits.concurrentRenders);
  }
}

// The only shared piece: small enough to review line by line.
export class TenantScopes {
  private readonly scopes = new Map<TenantId, TenantScope>();

  constructor(private readonly limits: TenantLimits) {}

  for(tenantId: TenantId): TenantScope {
    let scope = this.scopes.get(tenantId);
    if (!scope) {
      scope = new TenantScope(tenantId, this.limits);
      this.scopes.set(tenantId, scope);
    }
    return scope;
  }

  discard(tenantId: TenantId): void {
    this.scopes.delete(tenantId); // offboarding drops every cached byte for that tenant
  }
}
```

El servicio toma el inquilino de la sesión autenticada y nunca de la URL. Las claves de caché ya no necesitan el ID del inquilino, porque la caché misma pertenece a un solo inquilino.

```typescript
interface ReportDefinition {
  reportId: string;
  query: string;
}

interface ReportRepository {
  load(tenantId: TenantId, reportId: string): Promise<ReportDefinition>;
}

interface ReportRenderer {
  render(definition: ReportDefinition): Promise<string>;
}

interface AuthenticatedSession {
  userId: string;
  tenantId: TenantId;
}

export class ReportService {
  constructor(
    private readonly scopes: TenantScopes,
    private readonly repository: ReportRepository,
    private readonly renderer: ReportRenderer,
  ) {}

  async render(session: AuthenticatedSession, reportId: string): Promise<RenderedReport> {
    const scope = this.scopes.for(session.tenantId);
    const cached = scope.reports.get(reportId);
    if (cached) return cached;

    return scope.renderSlots.run(async () => {
      const definition = await this.repository.load(session.tenantId, reportId);
      const report: RenderedReport = {
        reportId,
        html: await this.renderer.render(definition),
        renderedAt: new Date(),
      };
      scope.reports.set(reportId, report);
      return report;
    });
  }
}

declare const repository: ReportRepository;
declare const renderer: ReportRenderer;
declare function currentSession(): Promise<AuthenticatedSession>;

const reports = new ReportService(new TenantScopes({ cacheEntries: 200, concurrentRenders: 4 }), repository, renderer);

export async function handleReportRequest(reportId: string): Promise<string> {
  const session = await currentSession();
  const report = await reports.render(session, reportId);
  return report.html;
}
```

El proceso, el código del generador y el almacén de informes siguen siendo compartidos. Es una decisión deliberada: procesos separados por inquilino costarían mucho más. El estado mutable que llevaba información entre inquilinos ahora está separado, y el código que sigue compartido no guarda datos de ningún inquilino entre llamadas. Para inquilinos con requisitos estrictos de aislamiento, llevarías la frontera más afuera, a un proceso, contenedor o máquina virtual separados.

## Cuándo usarlo

- Servicios multiinquilino donde los inquilinos no deben ver ni inferir los datos de los demás.
- Cachés, memoización y pools de conexiones que guardan datos o credenciales específicos de cada persona usuaria.
- Sistemas de plugins y extensiones donde código de distintas autorías se ejecuta en el mismo host.
- Navegadores, hipervisores y plataformas serverless que ejecutan código de partes que desconfían entre sí.
- Cualquier lugar donde un solo componente compartido tendría que contar con la confianza de cada persona usuaria al nivel de la más exigente.

## Cuándo no usarlo

- Datos realmente públicos e idénticos, como recursos estáticos o un catálogo de productos que todas las personas usuarias ven igual. Compartir esa caché no filtra nada.
- Sistemas de una sola persona usuaria o de un solo dominio de confianza, donde cada persona usuaria ya confía en todas las demás.
- Cuando las copias por principal multiplicarían código de seguridad complejo. Una sola biblioteca de autorización bien revisada es mejor que cien forks de ella; duplica el estado, no la lógica.
- Cuando el coste del aislamiento no guarda proporción con el riesgo, por ejemplo un plan gratuito para aficionados en un servicio pequeño donde un proceso dedicado por persona usuaria agotaría el host.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina caminos de fuga directos a través del estado compartido | Más memoria, más instancias, más configuración |
| Reduce los canales laterales de tiempos y desalojos | Caché menos eficiente: los datos más usados se duplican por inquilino |
| El bug o la carga de un inquilino no puede tocar el estado de otro | La carga de operación crece con el número de alcances |
| Una base compartida más pequeña que revisar y certificar | El aislamiento es parcial; el hardware y los kernels siguen compartidos |
| Simplifica la baja de clientes y el borrado de datos | Puede chocar con la economía de mecanismos si se duplica la lógica |

La tensión central está entre la eficiencia y el aislamiento, y entre el mecanismo común mínimo y la economía de mecanismos. Compartir es más barato, y un mecanismo es más fácil de revisar que muchos. Resuélvela separando el estado y compartiendo el código: cada principal tiene su propia caché, pool y claves, mientras que el código que los gestiona es una sola implementación pequeña y revisada. Después elige hasta dónde llevar la frontera (objeto, proceso, contenedor, máquina virtual, hardware separado) según cuánto desconfíen los principales entre sí.

## Notas de implementación

- **Deriva el alcance de la autenticación.** El ID de inquilino que selecciona un alcance debe venir de la sesión o el token verificados, nunca de un header o parámetro de consulta que controla el cliente.
- **Acota cada alcance.** Las cachés por inquilino sin límite se convierten en una fuga de memoria proporcional a tu número de clientes. Desaloja los alcances inactivos.
- **Vigila las partes compartidas residuales.** Los logs, las etiquetas de métricas, los mensajes de error y los archivos temporales son fáciles de olvidar. Un stack trace que incluye la consulta de otro inquilino es una fuga a través de un mecanismo compartido.
- **Prefiere claves por principal para el almacenamiento compartido.** Cuando los datos tienen que estar en una base de datos o bucket compartidos, las claves de cifrado por inquilino limitan lo que un bug entre inquilinos puede exponer.
- **Recuerda el hardware.** Las cachés de CPU, los predictores de saltos y la memoria también son mecanismos compartidos. La familia de ataques [Spectre](https://en.wikipedia.org/wiki/Spectre_(security_vulnerability)) mostró que las fronteras de proceso por sí solas no detienen las fugas entre código que se ejecuta en el mismo equipo.
- **Haz pruebas de fugas.** Escribe pruebas que ejecuten dos inquilinos con IDs idénticos y verifiquen que ninguno ve los resultados del otro, incluso después de un desalojo.

## Usos conocidos

- El Site Isolation de Chromium coloca las páginas de sitios distintos en procesos de renderizado distintos, una respuesta a Spectre que reduce el mecanismo compartido entre sitios.
- Chrome particiona su caché HTTP por sitio de nivel superior, para que un sitio no pueda averiguar si otro guardó un recurso en caché.
- AWS Firecracker ejecuta funciones serverless en máquinas virtuales ligeras en lugar de compartir un kernel entre clientes.
- El aislamiento de tablas de páginas del kernel de Linux (KPTI) deja de compartir los mapeos del kernel con el espacio de usuario para mitigar Meltdown.
- Muchas plataformas de software como servicio ofrecen claves de cifrado por inquilino y despliegues dedicados «de un solo inquilino» para clientes que necesitan un aislamiento más fuerte.

## Patrones relacionados

- [Mamparo](../mamparo/): aísla capacidad para la disponibilidad; el mecanismo común mínimo aísla estado para la confidencialidad.
- [Vecino ruidoso](../vecino-ruidoso/): el antipatrón que aparece cuando los inquilinos comparten demasiada capacidad.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): evita compartir entre nodos para escalar, no entre personas usuarias por seguridad.
- [Caja de arena](../caja-de-arena/): confina código que no es de confianza; a menudo es el mecanismo que le da a cada principal su propio espacio.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): lleva la misma idea a pilas completas de infraestructura por grupo de inquilinos.
- [Economía de mecanismos](../economía-de-mecanismos/): el principio en competencia; comparte el código simple, separa el estado.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): limita lo que cada principal puede hacer; el mecanismo común mínimo limita lo que los principales comparten.
- [Defensa en profundidad](../defensa-en-profundidad/): el aislamiento es una capa que sigue en pie cuando fallan las verificaciones de acceso.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, vol. 63, núm. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Matt Bishop, *Computer Security: Art and Science*, 2.ª edición, Addison-Wesley, 2018.
- Richard E. Smith, «A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles», *IEEE Security & Privacy*, vol. 10, núm. 6, 2012.
- Charles Reis, Alexander Moshchuk y Nasko Oskov, «Site Isolation: Process Separation for Web Sites within the Browser», 28th USENIX Security Symposium, 2019. <https://www.usenix.org/conference/usenixsecurity19/presentation/reis>
- Alexandru Agache y otros, «Firecracker: Lightweight Virtualization for Serverless Applications», 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI), 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Paul Kocher y otros, «Spectre Attacks: Exploiting Speculative Execution», IEEE Symposium on Security and Privacy, 2019. <https://spectreattack.com/>
- Thomas Ristenpart, Eran Tromer, Hovav Shacham y Stefan Savage, «Hey, You, Get Off of My Cloud: Exploring Information Leakage in Third-Party Compute Clouds», ACM CCS, 2009.
- Chrome for Developers, «Gaining security and privacy by partitioning the cache». <https://developer.chrome.com/blog/http-cache-partitioning>
- Microsoft, «Noisy Neighbor antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
