---
title: Inner source
slug: inner-source
category: organizational
kind: pattern
summary: Aplica las prácticas de colaboración del código abierto dentro de una empresa, para que cualquier ingeniero pueda encontrar, leer y contribuir al código de otro equipo mientras ese equipo sigue siendo responsable de él.
aliases:
  - InnerSource
  - Código abierto interno
  - Código abierto corporativo
  - Inner Source
  - Internal open source
tags:
  - collaboration
  - open-source
  - code-ownership
  - developer-experience
related:
  - propiedad-colectiva-del-código
  - revisión-de-código
  - equipo-de-plataforma
  - comunidad-de-práctica
  - ley-de-conway
  - no-inventado-aquí
  - reinventar-la-rueda
  - documentación-como-código
---
# Inner source

## Resumen

El inner source lleva los hábitos de trabajo de los proyectos de [código abierto](https://en.wikipedia.org/wiki/Open-source_software_development) dentro de los muros de una organización. Los repositorios son visibles para cada ingeniero, un equipo que necesita un cambio en el componente de otro equipo puede proponerlo como pull request en lugar de abrir una solicitud y esperar, y el equipo dueño revisa y fusiona las contribuciones según reglas publicadas. La propiedad sigue siendo clara; solo se abre la posibilidad de contribuir.

## También conocido como

InnerSource (la grafía que usa la comunidad InnerSource Commons); código abierto interno (Internal open source); código abierto corporativo.

## Intención

Eliminar el cuello de botella de «solo el equipo dueño puede cambiar este código» sin renunciar a la rendición de cuentas, para que los componentes compartidos mejoren a la velocidad de las necesidades de sus usuarios y dejen de multiplicarse las implementaciones duplicadas en la empresa.

## Problema

Un minorista tiene una biblioteca compartida de cálculo de impuestos que es del equipo de la plataforma financiera. El equipo de checkout necesita que admita una regla fiscal nueva para los vendedores del marketplace. Abre una solicitud. El equipo de la plataforma financiera está de acuerdo en que tiene sentido y la pone en su backlog detrás de las solicitudes de otros seis equipos; la estimación es de dos trimestres.

El equipo de checkout tiene una fecha de lanzamiento. Copia la biblioteca a su propio repositorio, añade la regla y entrega. Un año después hay cuatro forks de la biblioteca de impuestos en la empresa, cada uno con correcciones de bugs distintas, dos de ellos calculando de forma distinta un caso límite de redondeo. Una auditoría descubre que el mismo pedido puede tener impuestos distintos según el canal que lo registró. Nadie eligió este resultado. Es la consecuencia predecible de un componente del que dependen muchos equipos y que solo un equipo puede cambiar.

La política contraria también falla. Una empresa que deja a cualquiera hacer push a cualquier repositorio obtiene cambios rápidos y ninguna rendición de cuentas: una corrección rápida de un equipo rompe las invariantes de otro, nadie la revisa con contexto real, y los dueños originales dejan de sentirse responsables del código que ya no controlan.

## Contexto y fuerzas

- **Los componentes compartidos tienen más usuarios que dueños.** La demanda de cambios siempre supera la capacidad del equipo dueño.
- **Esperar engendra forks.** Cuando el camino oficial es lento, los equipos copian y modifican, y las copias divergen. Esto es [Reinventar la rueda](../reinventar-la-rueda/) por necesidad, a menudo reforzado por el [No inventado aquí](../no-inventado-aquí/).
- **La propiedad debe seguir clara.** Alguien debe responder por la calidad, la guardia y el roadmap del componente.
- **Los contribuidores no tienen el contexto.** Un invitado de otro equipo no conoce la historia, las invariantes ni las convenciones del componente.
- **Las contribuciones le cuestan al anfitrión.** Revisar, acompañar y mantener el código de otra persona lleva un tiempo que no incluía el plan propio del equipo anfitrión.
- **La estructura de la organización moldea el código.** Por la [Ley de Conway](../ley-de-conway/), los componentes que solo puede cambiar un equipo tienden a moldearse alrededor de las prioridades de ese equipo.

## Solución

Adopta las prácticas que permiten a los proyectos de código abierto aceptar contribuciones de desconocidos manteniendo un diseño coherente:

- **Abierto por omisión.** El código fuente, los issues, los documentos de diseño y los roadmaps son visibles para todos los ingenieros. El descubrimiento es la mitad de la batalla: la gente no puede contribuir a lo que no puede encontrar.
- **Camino de contribución documentado.** Cada repositorio de inner source tiene un README que explica qué hace el componente y un archivo CONTRIBUTING que explica cómo construir, probar, proponer cambios y obtener una revisión. Estos archivos de «documentación base» son un patrón de InnerSource Commons por derecho propio.
- **Committers de confianza.** Integrantes nombrados del equipo anfitrión (o contribuidores probados de otros sitios) revisan y fusionan las contribuciones de los invitados, acompañan a los contribuidores y protegen el diseño del componente. InnerSource Commons llama a este papel el trusted committer (committer de confianza).
- **Comunicación escrita y asíncrona.** Las discusiones ocurren en issues y pull requests donde los futuros contribuidores las puedan leer, no en conversaciones de pasillo.
- **Expectativas de nivel de servicio.** El anfitrión se compromete a responder a las contribuciones dentro de un tiempo declarado, y los contribuidores se comprometen a dar soporte a lo que contribuyen durante un periodo después de la fusión (el patrón de la «garantía de 30 días»).
- **Reconocimiento.** Las contribuciones al código de otros equipos cuentan en las evaluaciones de desempeño y se celebran, o nadie va a dedicarles tiempo.

Los participantes son:

- **Equipo anfitrión**: es dueño del componente, su roadmap y su operación. Decide qué aceptar.
- **Contribuidor invitado**: un ingeniero de otro equipo que necesita un cambio y se ofrece a hacerlo.
- **Committer de confianza**: revisa, acompaña y fusiona; actúa como puente entre el anfitrión y los invitados.
- **Persona dueña de producto del componente**: prioriza el trabajo propio del equipo anfitrión y decide si las funcionalidades propuestas encajan en la dirección del componente.
- **Herramientas compartidas**: una plataforma de alojamiento de código para toda la empresa con búsqueda, pull requests, integración continua y reglas de propiedad del código.

El inner source difiere de la [Propiedad colectiva del código](../propiedad-colectiva-del-código/). En la propiedad colectiva, cualquiera de un equipo puede cambiar cualquier parte del código de ese equipo en cualquier momento. En el inner source, la propiedad se queda con un equipo; otros equipos contribuyen mediante un camino revisado y documentado. También difiere de simplemente poner todo en un monorepositorio: un [Monorepositorio](../monorepositorio/) hace que el código sea alcanzable físicamente, mientras que el inner source trata de las reglas sociales y de procedimiento que hacen que las contribuciones sean bienvenidas y seguras.

## Estructura

```mermaid
sequenceDiagram
    participant G as Guest contributor (checkout team)
    participant R as Repository (README, CONTRIBUTING)
    participant TC as Trusted committer (finance platform)
    participant CI as Continuous integration
    G->>R: Find component, read contribution guide
    G->>TC: Open issue describing the need
    TC-->>G: Agree on approach, point to the right seams
    G->>R: Open pull request with change and tests
    R->>CI: Build and test
    CI-->>TC: Checks pass
    TC->>G: Review comments
    G->>R: Revise
    TC->>R: Merge and release
    Note over G,TC: Guest supports the change for 30 days after merge
```

El invitado encuentra el componente mediante la búsqueda compartida, lee su guía de contribución y abre un issue antes de escribir mucho código, para que el enfoque se acuerde antes de gastar esfuerzo. El committer de confianza señala los puntos de extensión correctos, revisa el pull request una vez que pasan las verificaciones automatizadas y lo fusiona. Después el equipo anfitrión es dueño del cambio, con el invitado comprometido a responder por los bugs durante un periodo de garantía.

## Ejemplo

El inner source es sobre todo cultura, pero un poco de automatización mantiene visibles sus promesas. Este trabajo de TypeScript se ejecuta cada noche contra una organización de GitHub. Para cada repositorio etiquetado con el topic `inner-source`, verifica que exista la documentación base y mide cuánto esperan los pull requests de invitados (de personas fuera del equipo anfitrión) una primera respuesta. Usa la API REST de GitHub con `fetch`.

```typescript
const API = "https://api.github.com";

interface Repo { name: string; topics: string[]; archived: boolean }
interface PullRequest {
  number: number;
  created_at: string;
  user: { login: string };
  html_url: string;
}
interface Review { submitted_at: string; user: { login: string } }
interface IssueComment { created_at: string; user: { login: string } }

interface HealthReport {
  repo: string;
  missingDocs: string[];
  guestPrs: number;
  medianFirstResponseHours: number | null;
  overdue: string[]; // PR URLs waiting longer than the response promise
}

class GitHub {
  constructor(private readonly token: string, private readonly org: string) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      headers: {
        authorization: `Bearer ${this.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    return (await res.json()) as T;
  }

  private async exists(path: string): Promise<boolean> {
    const res = await fetch(`${API}${path}`, {
      method: "HEAD",
      headers: { authorization: `Bearer ${this.token}` },
    });
    return res.ok;
  }

  repos = () => this.get<Repo[]>(`/orgs/${this.org}/repos?per_page=100`);
  teamMembers = (team: string) =>
    this.get<{ login: string }[]>(`/orgs/${this.org}/teams/${team}/members?per_page=100`);
  pulls = (repo: string) =>
    this.get<PullRequest[]>(`/repos/${this.org}/${repo}/pulls?state=all&per_page=50`);
  reviews = (repo: string, n: number) => this.get<Review[]>(`/repos/${this.org}/${repo}/pulls/${n}/reviews`);
  comments = (repo: string, n: number) =>
    this.get<IssueComment[]>(`/repos/${this.org}/${repo}/issues/${n}/comments`);
  hasFile = (repo: string, path: string) => this.exists(`/repos/${this.org}/${repo}/contents/${path}`);
}

const REQUIRED_DOCS = ["README.md", "CONTRIBUTING.md", ".github/CODEOWNERS"];
const HOUR_MS = 3_600_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function innerSourceHealth(
  gh: GitHub,
  hostTeams: Record<string, string>, // repo name -> host team slug
  responsePromiseHours: number,
  now = new Date(),
): Promise<HealthReport[]> {
  const repos = (await gh.repos()).filter((r) => !r.archived && r.topics.includes("inner-source"));

  return Promise.all(
    repos.map(async (repo): Promise<HealthReport> => {
      const docChecks = await Promise.all(REQUIRED_DOCS.map((p) => gh.hasFile(repo.name, p)));
      const missingDocs = REQUIRED_DOCS.filter((_, i) => !docChecks[i]);

      const team = hostTeams[repo.name];
      const hosts = new Set(team ? (await gh.teamMembers(team)).map((m) => m.login) : []);
      const guestPrs = (await gh.pulls(repo.name)).filter((pr) => !hosts.has(pr.user.login));

      const waits: number[] = [];
      const overdue: string[] = [];
      for (const pr of guestPrs) {
        const [reviews, comments] = await Promise.all([gh.reviews(repo.name, pr.number), gh.comments(repo.name, pr.number)]);
        const hostResponses = [
          ...reviews.map((r) => ({ at: r.submitted_at, who: r.user.login })),
          ...comments.map((c) => ({ at: c.created_at, who: c.user.login })),
        ]
          .filter((r) => hosts.has(r.who))
          .map((r) => new Date(r.at).getTime());
        const opened = new Date(pr.created_at).getTime();
        const first = hostResponses.length > 0 ? Math.min(...hostResponses) : null;
        const waitedHours = ((first ?? now.getTime()) - opened) / HOUR_MS;
        if (first !== null) waits.push(waitedHours);
        else if (waitedHours > responsePromiseHours) overdue.push(pr.html_url);
      }

      const med = median(waits);
      return {
        repo: repo.name,
        missingDocs,
        guestPrs: guestPrs.length,
        medianFirstResponseHours: med === null ? null : Math.round(med * 10) / 10,
        overdue,
      };
    }),
  );
}
```

La oficina del programa de inner source, o los propios equipos anfitriones, publican los resultados donde todos los puedan ver:

```typescript
const gh = new GitHub(process.env.GITHUB_TOKEN ?? "", "acme-retail");

const reports = await innerSourceHealth(
  gh,
  { "tax-engine": "finance-platform", "address-validation": "customer-data" },
  48, // host teams promise a first response within two days
);

for (const r of reports) {
  const docs = r.missingDocs.length ? `missing ${r.missingDocs.join(", ")}` : "docs ok";
  console.log(
    `${r.repo}: ${docs}; ${r.guestPrs} guest PRs; median first response ${r.medianFirstResponseHours ?? "n/a"} h; ${r.overdue.length} overdue`,
  );
  r.overdue.forEach((url) => console.log(`  waiting: ${url}`));
}
// tax-engine: docs ok; 7 guest PRs; median first response 9.5 h; 1 overdue
//   waiting: https://github.com/acme-retail/tax-engine/pull/212
// address-validation: missing CONTRIBUTING.md; 2 guest PRs; median first response 61 h; 0 overdue
```

Los números no son un marcador para castigar a los equipos. Hacen comprobable la promesa del anfitrión («respondemos en dos días»), y muestran dónde un equipo necesita ayuda: el equipo de validación de direcciones está recibiendo contribuciones sin una guía de contribución y está respondiendo despacio, lo que sugiere que necesita más tiempo de committers de confianza o menos prioridades en competencia.

## Cuándo usarlo

- Varios equipos dependen de un componente compartido, y el equipo dueño no puede seguir el ritmo de sus solicitudes.
- Ves forks, copias o reimplementaciones paralelas de la misma capacidad en distintos equipos.
- Los ingenieros están bloqueados esperando a otros equipos para cambios pequeños y bien entendidos.
- La organización ya usa una plataforma de alojamiento de código compartida y revisión basada en pull requests.
- Quieres difundir el conocimiento a través de las fronteras entre equipos y facilitar que los ingenieros se muevan entre equipos.

## Cuándo no usarlo

- El código está sujeto a una confidencialidad estricta o a una segregación regulatoria (algunos sistemas de seguridad, de trading o de datos personales). La apertura dentro de la empresa puede ser en sí misma un problema de cumplimiento.
- El equipo anfitrión no tiene ninguna capacidad para revisar y acompañar. Abrir las contribuciones sin tiempo de committers de confianza produce una cola de pull requests ignorados, lo que es peor que un «no» claro.
- El componente cambia tan rápido, o su diseño está tan poco asentado, que las contribuciones externas sobre todo chocarían con el trabajo en curso.
- La organización solo recompensa la producción en el roadmap propio de cada equipo. Sin reconocimiento por las contribuciones entre equipos, la gente no las va a hacer.
- El «componente compartido» es en realidad un detalle interno de un equipo sin otros usuarios. Mantenlo sencillo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los cuellos de botella del equipo dueño para cambios bien entendidos | Revisar y acompañar a los invitados le cuesta tiempo real al equipo anfitrión |
| Reduce los forks y las implementaciones duplicadas | El código del invitado puede no coincidir con el diseño del anfitrión y debe rehacerse |
| Difunde el conocimiento y construye relaciones entre equipos | Requiere cambio cultural, reconocimiento y apoyo de la dirección |
| La propiedad y la rendición de cuentas siguen claras | El descubrimiento y la documentación necesitan una inversión sostenida |
| Las discusiones escritas y públicas documentan las decisiones para quienes lean después | Las respuestas lentas del anfitrión desaniman rápido a los contribuidores |

La tensión central está entre la apertura y la custodia. Cuanto más libremente pueden contribuir otros, más rápido evoluciona un componente para sus usuarios, y más difícil es para sus dueños mantenerlo coherente y con soporte. El inner source resuelve esto como lo hacen los proyectos de código abierto sanos: contribuir está abierto, fusionar no. Invierte en committers de confianza, guías de contribución y verificaciones automatizadas para que decir que sí sea barato, y haz explícita la promesa de respuesta del equipo anfitrión para que los invitados sepan qué esperar.

## Notas de implementación

- **Empieza con uno o dos componentes muy demandados.** Los proyectos piloto con dolor real hacen visible el beneficio.
- **Escribe primero la documentación base.** El README, el CONTRIBUTING, un código de conducta y las reglas de propiedad del código bajan el coste de cada contribución posterior. Trátalos como [Documentación como código](../documentación-como-código/).
- **Protege el tiempo de los committers de confianza.** Dales a los committers de confianza una parte reconocida de su tiempo para revisar y acompañar, y rota el papel.
- **Acordad primero en los issues.** Pide a los invitados abrir un issue antes de un pull request grande, para que los conflictos de diseño salgan a la luz antes de escribir código.
- **Usa verificaciones automatizadas.** El linting, las pruebas y las reglas de [Revisión de código](../revisión-de-código/) que hace cumplir la integración continua permiten a quienes revisan centrarse en el diseño.
- **Hazlo visible y recompénsalo.** Cuenta las contribuciones entre equipos en las evaluaciones de desempeño y celébralas públicamente.
- **Conecta a las personas.** Una [Comunidad de práctica](../comunidad-de-práctica/) de inner source ayuda a los equipos anfitriones a compartir lo que funciona.
- **Combínalo con una plataforma.** Un [Equipo de plataforma](../equipo-de-plataforma/) dueño de componentes muy usados es un anfitrión natural, y el inner source evita que se convierta en una cola de tickets.

## Usos conocidos

- Tim O'Reilly acuñó el término en 2000 para describir el uso de las prácticas de código abierto dentro de las empresas.
- La adopción de PayPal, descrita por Andy Oram en *Getting Started with InnerSource*, es uno de los ejemplos corporativos mejor documentados.
- *Adopting InnerSource* de Danese Cooper y Klaas-Jan Stol reúne casos de estudio de varias empresas grandes.
- La fundación InnerSource Commons mantiene una biblioteca de patrones pública escrita por la comunidad, que incluye Trusted Committer, 30-Day Warranty y Base Documentation.

## Patrones relacionados

- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): cualquiera de un equipo puede cambiar cualquier parte de su código; el inner source abre un camino revisado para otros equipos mientras la propiedad se queda donde está.
- [Revisión de código](../revisión-de-código/): el mecanismo mediante el cual se aceptan las contribuciones de los invitados.
- [Equipo de plataforma](../equipo-de-plataforma/): es dueño de componentes compartidos y a menudo actúa como el equipo anfitrión.
- [Comunidad de práctica](../comunidad-de-práctica/): difunde los hábitos de inner source entre los equipos.
- [Ley de Conway](../ley-de-conway/): explica por qué la propiedad atada a un equipo moldea el código compartido, y por qué abrir las contribuciones cambia esa forma.
- [No inventado aquí](../no-inventado-aquí/): la actitud que el inner source contrarresta haciendo fácil reutilizar y mejorar el código de otros equipos.
- [Reinventar la rueda](../reinventar-la-rueda/): la duplicación que el inner source busca prevenir.
- [Documentación como código](../documentación-como-código/): mantiene las guías de contribución versionadas y revisadas junto al código.

## Referencias y lecturas adicionales

- Danese Cooper y Klaas-Jan Stol, *Adopting InnerSource: Principles and Case Studies*, O'Reilly Media, 2018. <https://innersourcecommons.org/learn/books/adopting-innersource-principles-and-case-studies/>
- Andy Oram, *Getting Started with InnerSource*, O'Reilly Media, 2015. <https://innersourcecommons.org/learn/books/getting-started-with-innersource/>
- InnerSource Commons, «InnerSource Patterns». <https://patterns.innersourcecommons.org/>
- InnerSource Commons, patrón «Trusted Committer». <https://patterns.innersourcecommons.org/p/trusted-committer>
- InnerSource Commons, patrón «30 Day Warranty». <https://patterns.innersourcecommons.org/p/30-day-warranty>
- Karl Fogel, *Producing Open Source Software*, O'Reilly Media, 2005. Las prácticas de código abierto que toma prestadas el inner source.
- Documentación de GitHub, «Setting guidelines for repository contributors». <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors>
- Wikipedia, «Inner source». <https://en.wikipedia.org/wiki/Inner_source>
