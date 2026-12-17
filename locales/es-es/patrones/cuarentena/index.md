---
title: Cuarentena
slug: cuarentena
category: cloud
kind: pattern
summary: Retén los artefactos de terceros, como paquetes, imágenes de contenedores e imágenes de sistema operativo, en un área aislada hasta que un proceso automatizado los verifique y los marque como seguros de usar.
aliases:
  - Cuarentena de artefactos
  - Cuarentena de dependencias
  - Quarantine
  - Artifact Quarantine
  - Dependency Quarantine
tags:
  - security
  - supply-chain
  - devops
  - governance
related:
  - guardián
  - defensa-en-profundidad
  - pipeline-de-despliegue
  - políticas-como-código
  - caja-de-arena
  - compila-una-vez-despliega-muchas
  - arquitectura-de-confianza-cero
---
# Cuarentena

## Resumen

El patrón Cuarentena trata cada artefacto que viene de fuera de tu equipo como no confiable hasta que se demuestre lo contrario. Los paquetes nuevos, las imágenes de contenedores, los módulos de infraestructura y las imágenes de proveedores caen en un almacén aislado, pasan un conjunto definido de revisiones automatizadas y solo entonces se publican en un almacén de confianza que las compilaciones y los despliegues tienen permitido usar. Todo lo que falla se queda bajo clave.

## También conocido como

Cuarentena de artefactos (artifact quarantine) y cuarentena de dependencias (dependency quarantine). Los productos de repositorios a menudo llaman al punto de aplicación un firewall de repositorio.

## Intención

Asegurar que el software de terceros entre en tu carga de trabajo solo después de haber sido verificado contra criterios explícitos aprobados por la organización, y hacer imposible consumir un artefacto que no haya pasado.

## Problema

Un equipo de plataforma opera unos cientos de servicios. Las personas desarrolladoras agregan paquetes de npm, extraen imágenes base de registros de contenedores públicos y copian módulos de Terraform de repositorios comunitarios cada vez que los necesitan. Las compilaciones obtienen las dependencias directamente de internet pública.

Un lunes, un paquete popular del que depende una biblioteca de registro publica una nueva versión de parche. La cuenta de la persona mantenedora fue comprometida, y la nueva versión contiene un script post-install que lee las variables de entorno y las envía a un servidor remoto. Como los servicios fijan solo las versiones mayores, cada compilación que corre ese día extrae el parche nuevo. Los runners de CI guardan credenciales de despliegue en su entorno. Para cuando alguien nota el aviso, docenas de compilaciones ya ejecutaron el script.

Nada en el código propio del equipo estaba mal. La debilidad era el camino por el que el código externo llegaba a sus sistemas: no había un punto de control entre «alguien publicó esto» y «nuestra compilación lo ejecutó». Los incidentes reales con esta forma, como los paquetes con typosquatting, las cuentas de personas mantenedoras secuestradas y los ataques de confusión de dependencias, se conocen en conjunto como [ataques a la cadena de suministro](https://en.wikipedia.org/wiki/Supply_chain_attack). Escanear después la aplicación terminada encuentra algunos problemas, pero para entonces el código malicioso ya se ejecutó en tu infraestructura de compilación.

## Contexto y fuerzas

- **El software de terceros es inevitable.** Las aplicaciones modernas son en su mayoría dependencias de código abierto, imágenes base públicas y componentes de proveedores.
- **Las fuentes públicas no están bajo tu control.** Los paquetes pueden reemplazarse, retirarse, sufrir typosquatting o publicarse desde una cuenta robada.
- **Las personas desarrolladoras necesitan velocidad.** Un proceso que tarda una semana en aprobar una versión de parche será evadido.
- **Las revisiones dependen del tipo de artefacto.** Verificar una imagen de sistema operativo es distinto de verificar un wheel de Python o un chart de Helm.
- **La confianza decae.** Un artefacto que estaba limpio ayer puede tener una vulnerabilidad crítica revelada mañana.
- **La aplicación debe ser técnica.** Una política que dice «usa solo paquetes aprobados» se ignora a menos que las compilaciones físicamente no puedan alcanzar los no aprobados.
- **Propiedad central contra local.** Un equipo central puede estandarizar el proceso, pero cada carga de trabajo puede tener requisitos extra.

## Solución

Divide el almacenamiento de artefactos en dos zonas y pon un proceso de verificación automatizado entre ellas.

1. **Solicitar.** Un consumidor (una persona desarrolladora, un pipeline o un bot de dependencias) pide un artefacto por fuente y por versión o digest exactos. Todavía nada es utilizable.
2. **Ingerir.** El proceso de cuarentena revisa que la solicitud esté autorizada, obtiene el artefacto de la fuente externa y lo guarda en un almacén no confiable que las compilaciones no pueden leer.
3. **Verificar.** Una serie de revisiones se ejecuta contra el artefacto. Las revisiones típicas incluyen integridad (el hash coincide con lo que publicó la fuente), procedencia (una firma o atestación válida del publicador esperado), vulnerabilidades conocidas, detección de malware, compatibilidad de licencias y reglas específicas del tipo, como «sin scripts de instalación» o «la imagen se ejecuta sin ser root».
4. **Decidir y publicar.** Si cada revisión requerida pasa, el artefacto se copia sin cambios al almacén de confianza, anotado con un informe de verificación. El informe registra qué se revisó, los resultados y una fecha de expiración después de la cual el veredicto deja de ser válido. Si cualquier revisión falla, el artefacto se queda en cuarentena y a quien lo pidió se le dice por qué.
5. **Señalar.** El proceso emite un evento para que los consumidores y los tableros sepan que el artefacto está disponible o fue rechazado.

Los consumidores se configuran para resolver dependencias solo desde el almacén de confianza. Los controles de red y de identidad hacen que el almacén no confiable e internet pública sean inalcanzables desde los agentes de compilación.

La cuarentena nunca modifica el artefacto. Decide, no repara. Arreglar una dependencia vulnerable significa pedir una versión más nueva y pasarla también por la cuarentena.

Los participantes son:

- **Consumidor**: pide artefactos y usa solo los de confianza.
- **Fuente externa**: un registro público, un sitio de descargas de un proveedor o un repositorio comunitario.
- **Almacén no confiable**: un área de retención aislada para los artefactos obtenidos pero no verificados.
- **Pipeline de verificación**: el conjunto configurable de revisiones, a menudo definido con [Políticas como código](../políticas-como-código/).
- **Almacén de confianza**: el registro o feed interno del que consumen las compilaciones y los despliegues.
- **Informe de verificación**: la evidencia firmada o guardada de cada decisión, con una expiración.

## Estructura

```mermaid
flowchart LR
    Dev[Consumer] -->|1. request name@version| Intake[Quarantine intake]
    Intake -->|2. fetch| Public[(Public registry)]
    Intake -->|store| Untrusted[(Untrusted store)]
    Untrusted --> Checks{3. Verification checks}
    Checks -->|pass| Trusted[(Trusted registry)]
    Checks -->|fail| Rejected[Rejected, reason recorded]
    Trusted -->|5. event: available| Dev
    Build[Build agents] -->|resolve only| Trusted
    Build -.-x|blocked by network policy| Public
```

El consumidor pide un artefacto específico. La ingesta lo obtiene al almacén no confiable. Las revisiones se ejecutan ahí, donde nada puede ejecutarlo como parte de una compilación. Los artefactos que pasan se copian, byte por byte, al registro de confianza con su informe; los que fallan se registran con la razón. Los agentes de compilación solo pueden alcanzar el registro de confianza, que es la pieza que convierte una política en un control aplicado.

## Ejemplo

Este servicio en TypeScript maneja las solicitudes de cuarentena para paquetes de npm. Cada revisión es una pequeña función que devuelve un veredicto, así que distintos tipos de artefactos pueden conectar distintas listas de revisiones. El registro y los escáneres son interfaces, ya que en la práctica son productos externos.

```typescript
type Verdict = { check: string; passed: boolean; severity: "blocking" | "advisory"; detail: string };

interface ArtifactRef { ecosystem: "npm"; name: string; version: string }

interface FetchedArtifact {
  ref: ArtifactRef;
  tarball: Uint8Array;
  sha512: string;            // computed locally, base64
  publishedIntegrity: string; // what the registry metadata claims
  manifest: { scripts?: Record<string, string>; license?: string };
  attestation?: { issuer: string; subject: string };
}

interface VerificationReport {
  ref: ArtifactRef;
  sha512: string;
  verdicts: Verdict[];
  trusted: boolean;
  verifiedAt: string;
  expiresAt: string;
}

type Check = (artifact: FetchedArtifact) => Promise<Verdict>;

interface QuarantineDeps {
  fetchFromUpstream(ref: ArtifactRef): Promise<FetchedArtifact>;
  saveUntrusted(artifact: FetchedArtifact): Promise<void>;
  publishTrusted(artifact: FetchedArtifact, report: VerificationReport): Promise<void>;
  recordRejection(report: VerificationReport): Promise<void>;
  emit(event: { type: "ArtifactTrusted" | "ArtifactRejected"; report: VerificationReport }): Promise<void>;
  now(): Date;
}

export class PackageQuarantine {
  constructor(
    private readonly deps: QuarantineDeps,
    private readonly checks: Check[],
    private readonly validityDays = 30,
  ) {}

  async process(ref: ArtifactRef): Promise<VerificationReport> {
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(ref.version)) {
      throw new Error(`Exact versions only; got "${ref.version}"`);
    }
    const artifact = await this.deps.fetchFromUpstream(ref);
    await this.deps.saveUntrusted(artifact);

    // Run every check so the report is complete, even after a failure.
    const verdicts = await Promise.all(
      this.checks.map((check) =>
        check(artifact).catch((error: unknown): Verdict => ({
          check: check.name || "unknown",
          passed: false, // a check that crashes is a failure, never a pass
          severity: "blocking",
          detail: `check errored: ${String(error)}`,
        })),
      ),
    );

    const now = this.deps.now();
    const report: VerificationReport = {
      ref,
      sha512: artifact.sha512,
      verdicts,
      trusted: verdicts.every((v) => v.passed || v.severity === "advisory"),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.validityDays * 86_400_000).toISOString(),
    };

    if (report.trusted) {
      await this.deps.publishTrusted(artifact, report);
      await this.deps.emit({ type: "ArtifactTrusted", report });
    } else {
      await this.deps.recordRejection(report);
      await this.deps.emit({ type: "ArtifactRejected", report });
    }
    return report;
  }
}
```

Las revisiones en sí son funciones ordinarias. Estas cuatro cubren la integridad, la procedencia, la ejecución de código en la instalación y las vulnerabilidades conocidas:

```typescript
declare const vulnerabilityDb: { lookup(ref: ArtifactRef): Promise<{ id: string; cvss: number }[]> };

const integrityMatches: Check = async function integrityMatches(a) {
  const ok = a.publishedIntegrity === `sha512-${a.sha512}`;
  return { check: "integrity", passed: ok, severity: "blocking", detail: ok ? "hash matches" : "hash mismatch" };
};

const hasProvenance: Check = async function hasProvenance(a) {
  const ok = a.attestation !== undefined && a.attestation.issuer.startsWith("https://");
  return { check: "provenance", passed: ok, severity: "advisory", detail: ok ? `attested by ${a.attestation!.issuer}` : "no attestation" };
};

const noInstallScripts: Check = async function noInstallScripts(a) {
  const risky = ["preinstall", "install", "postinstall"].filter((s) => a.manifest.scripts?.[s]);
  return { check: "install-scripts", passed: risky.length === 0, severity: "blocking", detail: risky.join(", ") || "none" };
};

const noCriticalVulns: Check = async function noCriticalVulns(a) {
  const critical = (await vulnerabilityDb.lookup(a.ref)).filter((v) => v.cvss >= 9);
  return { check: "vulnerabilities", passed: critical.length === 0, severity: "blocking", detail: critical.map((v) => v.id).join(", ") || "no critical findings" };
};

declare const deps: QuarantineDeps;
const quarantine = new PackageQuarantine(deps, [integrityMatches, hasProvenance, noInstallScripts, noCriticalVulns]);

const report = await quarantine.process({ ecosystem: "npm", name: "date-fns", version: "3.6.0" });
console.log(report.trusted ? "available in internal registry" : report.verdicts.filter((v) => !v.passed));
```

Del lado del consumo, el gestor de paquetes de la compilación apunta solo al registro de confianza, y un paso del pipeline vuelve a revisar que cada artefacto resuelto tenga un informe que no haya expirado. Esa segunda revisión atiende la fuerza de «la confianza decae»: un artefacto aprobado hace 40 días debe volver a verificarse antes de que la siguiente publicación lo use.

## Cuándo usarlo

- Tu carga de trabajo consume artefactos construidos fuera de tu equipo: paquetes de código abierto, imágenes de contenedores públicas, módulos de infraestructura comunitarios o imágenes e instaladores de sistemas operativos de proveedores.
- Una dependencia comprometida tendría consecuencias serias, como acceso a credenciales de producción, datos de clientes o sistemas regulados.
- Debes demostrarles a auditores o clientes qué componentes de terceros se aprobaron, por quién y con qué evidencia.
- Muchos equipos consumen las mismas fuentes externas y se beneficiarían de un solo proceso de verificación compartido y estandarizado.
- Ya operas un registro o espejo interno de artefactos y puedes hacerlo la única fuente alcanzable.

## Cuándo no usarlo

- Para los artefactos que tu propio pipeline construye a partir de tu propio código fuente. Esos necesitan firma y promoción a través de un [Pipeline de despliegue](../pipeline-de-despliegue/), donde [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/) mantiene idénticos los bytes probados, no cuarentena.
- Para validar solicitudes o datos no confiables en tiempo de ejecución. Ese es el trabajo de un [Guardián](../guardián/) o de la validación de entradas, no de un proceso de artefactos.
- Cuando el equipo no tiene reglas de validación acordadas. Una cuarentena con criterios vagos o lo aprueba todo o lo bloquea todo.
- Para prototipos desechables sin secretos ni camino a producción, donde la sobrecarga pesa más que el riesgo.
- Como reemplazo del escaneo continuo. Pasar la cuarentena es un veredicto en un momento dado, no una garantía permanente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código no confiable nunca llega sin revisión a las compilaciones ni a producción | Agrega latencia entre «existe una versión nueva» y «podemos usarla» |
| Crea un registro auditable de cada artefacto de terceros | Requiere operar y asegurar dos almacenes y un pipeline de verificación |
| Centraliza las revisiones de la cadena de suministro en lugar de repetirlas por equipo | Los falsos positivos bloquean a las personas desarrolladoras e invitan a buscar atajos |
| Se impone con controles de red y de identidad, no con buena voluntad | Los parches de seguridad urgentes también deben esperar la cuarentena a menos que haya un camino rápido |
| Los informes que expiran fuerzan una reevaluación periódica | Las revisiones solo encuentran problemas conocidos; el malware novedoso puede pasar |

La tensión central está entre la seguridad y el flujo de las personas desarrolladoras. Cada revisión que agregas baja el riesgo de un artefacto malicioso o vulnerable, y cada revisión también agrega retraso y otra forma en que una solicitud legítima puede rechazarse. Si la cuarentena es lenta u opaca, las personas desarrolladoras copiarán código a mano o encontrarán otro camino a internet, y terminarás menos seguro que antes. Mantenla rápida y de autoservicio: revisiones automatizadas, minutos y no días, razones de rechazo claras y un camino acelerado para las correcciones de seguridad críticas que todavía ejecute las revisiones bloqueantes.

## Notas de implementación

- **Pide versiones o digests exactos.** Poner en cuarentena «latest» no tiene sentido; el artefacto al que apunta una etiqueta puede cambiar después de la aprobación.
- **Nunca ejecutes durante la verificación a menos que sea en un entorno aislado.** Algunas revisiones, como el análisis dinámico de malware, necesitan ejecutar el artefacto. Hazlo en una [Caja de arena](../caja-de-arena/) desechable y con red restringida, nunca en agentes de compilación compartidos.
- **Falla cerrado.** Una revisión que se cae o agota su tiempo de espera es una falla. Un artefacto con un informe incompleto no es de confianza.
- **Haz difícil la evasión.** Bloquea el acceso directo a internet de los agentes de compilación, y usa controles de identidad para que solo el proceso de cuarentena pueda escribir en el almacén de confianza. Aquí es donde la [Defensa en profundidad](../defensa-en-profundidad/) y la [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) se encuentran con el patrón.
- **Vuelve a escanear los artefactos de confianza.** Se revelan vulnerabilidades nuevas a diario. Vuelve a ejecutar las revisiones sobre los artefactos guardados y revoca la confianza cuando aparezca un hallazgo bloqueante.
- **Sepáralo de la cuarentena de pruebas inestables.** Los equipos también ponen «en cuarentena» las pruebas poco confiables sacándolas de la suite principal. Esa práctica comparte el nombre, no el propósito.
- **Considera comprarlo.** Los productos de firewall de repositorio y los catálogos curados de código abierto implementan mucho de esto. Compara su costo con el de operar tu propio proceso.
- **Prueba con muestras malas conocidas.** Conserva un pequeño conjunto de artefactos que fallan a propósito (hash equivocado, scripts de instalación, vulnerabilidad crítica conocida) y pásalos por la cuarentena con regularidad para comprobar que las revisiones todavía bloquean.

## Usos conocidos

- El Azure Architecture Center de Microsoft documenta el patrón para imágenes de contenedores, paquetes, módulos de infraestructura como código e imágenes de sistemas operativos.
- El Secure Supply Chain Consumption Framework (S2C2F), mantenido ahora bajo la Open Source Security Foundation (OpenSSF), recomienda ingerir las dependencias de código abierto mediante espejos internos y escanearlas antes de usarlas.
- El producto de firewall de repositorio de Sonatype puede poner en cuarentena los componentes de código abierto que violan la política antes de que lleguen a un gestor de repositorios.
- Los productos de seguridad de correo ponen en cuarentena los mensajes sospechosos para revisarlos antes de entregarlos, una aplicación más antigua de la misma idea.

## Patrones relacionados

- [Guardián](../guardián/): valida y sanea las solicitudes en tiempo de ejecución en el borde; la cuarentena valida los artefactos de software antes de que entren a la compilación.
- [Defensa en profundidad](../defensa-en-profundidad/): la cuarentena es una capa, seguida del escaneo continuo y los controles en tiempo de ejecución.
- [Pipeline de despliegue](../pipeline-de-despliegue/): consume solo artefactos de confianza y agrega sus propias revisiones antes de publicar.
- [Políticas como código](../políticas-como-código/): expresa las reglas de verificación para que estén versionadas, revisadas y se puedan probar.
- [Caja de arena](../caja-de-arena/): el entorno aislado para las revisiones que deben ejecutar un artefacto.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la contraparte interna, que mantiene tus propios artefactos sin cambios desde la compilación hasta producción.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): la postura más amplia de nunca confiar en una entrada por el lugar de donde vino.

## Referencias y lecturas adicionales

- Microsoft, «Quarantine pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine>
- Microsoft, «Gatekeeper pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- OpenSSF, «Secure Supply Chain Consumption Framework (S2C2F)». <https://github.com/ossf/s2c2f>
- OpenSSF, «SLSA: Supply-chain Levels for Software Artifacts». <https://slsa.dev/>
- National Institute of Standards and Technology, *Cybersecurity Supply Chain Risk Management Practices for Systems and Organizations*, NIST Special Publication 800-161 Revision 1, 2022.
- National Institute of Standards and Technology, *Secure Software Development Framework (SSDF) Version 1.1*, NIST Special Publication 800-218, 2022.
- Marc Ohm, Henrik Plate, Arnold Sykosch y Michael Meier, «Backstabber's Knife Collection: A Review of Open Source Software Supply Chain Attacks», DIMVA 2020, Springer, 2020.
- Wikipedia, «Supply chain attack». <https://en.wikipedia.org/wiki/Supply_chain_attack>
