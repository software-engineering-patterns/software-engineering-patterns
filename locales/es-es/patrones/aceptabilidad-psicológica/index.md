---
title: Aceptabilidad psicológica
slug: aceptabilidad-psicológica
category: security
kind: pattern
summary: Diseña los mecanismos de seguridad para que el camino seguro sea el fácil y natural, y para que coincida con la forma en que las personas ya piensan en lo que quieren proteger.
aliases:
  - Seguridad usable
  - Facilidad de uso seguro
  - Psychological Acceptability
  - Usable security
  - Ease of safe use
tags:
  - saltzer-schroeder
  - usability
  - human-factors
  - ux
related:
  - seguro-por-defecto
  - valores-predeterminados-a-prueba-de-fallos
  - autenticación-multifactor
  - inicio-de-sesión-único
  - economía-de-mecanismos
  - principio-de-mínimo-privilegio
  - separación-de-privilegios
---
# Aceptabilidad psicológica

## Resumen

La aceptabilidad psicológica dice que un mecanismo de protección solo funciona si las personas lo usan correctamente, de forma rutinaria y sin esfuerzos heroicos. Diseña la interfaz para que la opción segura sea la fácil, expresa los controles en los términos en que las personas ya piensan, y gasta fricción solo donde el riesgo lo justifica. Un mecanismo que las personas usuarias esquivan no da ninguna protección, por muy fuerte que parezca sobre el papel.

## También conocido como

Seguridad usable (usable security), facilidad de uso seguro (ease of safe use). El campo de investigación que surgió de este principio se llama [seguridad usable](https://en.wikipedia.org/wiki/Usable_security).

## Intención

Hacer que el mecanismo de protección se ajuste a las personas que lo usan, para que el uso correcto sea el camino de menor resistencia y los errores causados por la confusión o el cansancio sean raros.

## Problema

Saltzer y Schroeder enunciaron el principio en 1975: «Es esencial que la interfaz humana esté diseñada para la facilidad de uso, de modo que las personas usuarias apliquen de forma rutinaria y automática los mecanismos de protección correctamente». Añadieron un segundo punto, que a menudo se olvida: «en la medida en que la imagen mental que la persona usuaria tiene de sus objetivos de protección coincida con los mecanismos que debe usar, los errores se minimizarán».

Piensa en una función para compartir documentos en la wiki interna de una empresa. Quienes la desarrollaron expusieron directamente el modelo real de control de acceso: un diálogo con un campo de principal y casillas para `read`, `write`, `comment`, `share` e `inherit`, más un interruptor aparte de «enlace público» en otra pestaña. Una gerente de producto quiere que tres colegas comenten un pronóstico trimestral. No está segura de si `comment` implica `read`, así que marca todo. Para evitar un correo de «no lo puedo abrir» un viernes por la noche, también activa el enlace público. Ahora el pronóstico lo puede editar y volver a compartir cualquiera que vea el enlace, que termina pegado en un ticket de soporte de un proveedor.

Nadie en esta historia fue descuidado en el sentido habitual. El mecanismo les pidió a las personas traducir «deja que estas tres personas comenten» a un lenguaje de especificación que no coincidía con su objetivo, y el coste de equivocarse un poco en la dirección restrictiva (una colega molesta) parecía mayor que el de equivocarse en la dirección permisiva (una exposición invisible). Saltzer y Schroeder predijeron exactamente esto: «Si debe traducir su imagen de sus necesidades de protección a un lenguaje de especificación radicalmente distinto, cometerá errores».

## Contexto y fuerzas

- **Las personas tienen objetivos distintos de la seguridad.** Quieren terminar su trabajo. La seguridad que bloquea el trabajo se esquiva: contraseñas en notas adhesivas, cuentas compartidas, advertencias desactivadas.
- **Las personas usuarias actúan según modelos mentales, no según mecanismos.** Piensan en «mi equipo», «este documento» y «por una semana», no en principales, bits de permisos y herencia.
- **La fricción es un presupuesto.** Cada aviso, advertencia y confirmación gasta atención. Si la gastas en todas partes se acaba, que es la [fatiga de alarmas](https://en.wikipedia.org/wiki/Alarm_fatigue) aplicada al software.
- **Los errores se perciben de forma asimétrica.** Una configuración demasiado restrictiva causa una queja visible hoy; una demasiado permisiva causa un riesgo invisible que quizá nunca salga a la luz.
- **Los controles para expertos siguen importando.** Quienes administran necesitan configuraciones precisas y auditables. Esconderlas por completo hace que el sistema sea menos seguro para quienes lo operan.
- **La fortaleza y la usabilidad pueden alinearse.** Las passkeys son a la vez más fuertes y más fáciles que las contraseñas; la disyuntiva no siempre lo es.

## Solución

Trata a la persona como parte del sistema de protección y diseña para ella. Cuatro movimientos hacen la mayor parte del trabajo.

1. **Modela intenciones, no mecanismos.** Ofrece opciones en el vocabulario de la persona usuaria («las personas de Acme pueden ver») y tradúcelas a las entradas de control de acceso subyacentes en código que puedas revisar y probar.
2. **Haz que el camino seguro sea el predeterminado y el más corto.** La menor cantidad de clics debe llevar a un resultado seguro. Las opciones más arriesgadas existen, pero requieren una acción deliberada. Esto se solapa con [Seguro por defecto](../seguro-por-defecto/), que trata de la configuración con la que se entrega el sistema; la aceptabilidad psicológica trata de cada interacción posterior.
3. **Muestra las consecuencias en lenguaje claro antes de que ocurran.** Una vista previa de una oración («Cualquiera con el enlace puede editar esto hasta que lo desactives») detecta más errores que cualquier cantidad de casillas.
4. **Ajusta la fricción al riesgo.** Ningún aviso para acciones de bajo riesgo, una confirmación para las moderadas, y un paso deliberado (volver a escribir un nombre, un segundo factor reciente) para las acciones peligrosas y difíciles de deshacer.

Los participantes son:

- **Persona usuaria**: alguien con un objetivo y un modelo mental de lo que quiere proteger.
- **Modelo de intenciones**: el vocabulario que ofrece la interfaz, elegido para coincidir con el modelo mental de la persona usuaria.
- **Traductor**: código que asocia una intención con el mecanismo preciso (entradas de control de acceso, alcances de tokens, reglas de firewall).
- **Vista previa de consecuencias**: una descripción en lenguaje claro generada a partir de la misma intención, para que lo que leen las personas usuarias sea lo que hace el sistema.
- **Política de fricción**: decide cuánta confirmación necesita una acción según su riesgo.

## Estructura

```mermaid
flowchart LR
    U[User goal] --> I[Intent model]
    I --> P[Consequence preview]
    I --> F[Friction policy]
    F -->|none, confirm, or retype| C[Commit]
    P --> U
    C --> T[Translator]
    T --> A[(Access-control entries)]
```

La persona usuaria expresa un objetivo a través del modelo de intenciones. El sistema muestra una vista previa derivada de esa intención y pide una confirmación proporcional al riesgo. Solo entonces el traductor produce las entradas de control de acceso de bajo nivel. Como la vista previa y la traducción salen del mismo objeto de intención, la oración que lee la persona usuaria no puede desviarse de lo que el sistema hace cumplir.

## Ejemplo

Este servicio para compartir reemplaza el diálogo de bits de permisos con intenciones. La oración de vista previa, el nivel de fricción y la lista de control de acceso se derivan todos de un solo valor.

```typescript
type Audience =
  | { kind: "people"; emails: readonly string[] }
  | { kind: "organization"; domain: string }
  | { kind: "anyone-with-link" };

type Access = "view" | "comment" | "edit";
type Sensitivity = "public" | "internal" | "confidential";

export interface ShareIntent {
  documentId: string;
  documentTitle: string;
  audience: Audience;
  access: Access;
  expiresInDays: number | null;
}

type Permission = "read" | "comment" | "write";

interface AclEntry {
  principal: string;
  permissions: readonly Permission[];
  expiresAt: Date | null;
}

const PERMISSIONS: Record<Access, readonly Permission[]> = {
  view: ["read"],
  comment: ["read", "comment"],
  edit: ["read", "comment", "write"],
};

const ACCESS_VERB: Record<Access, string> = { view: "view", comment: "view and comment on", edit: "edit" };

export function toAcl(intent: ShareIntent, now: Date): AclEntry[] {
  const expiresAt = intent.expiresInDays === null ? null : new Date(now.getTime() + intent.expiresInDays * 86_400_000);
  const permissions = PERMISSIONS[intent.access]; // never grants "share": re-sharing is an owner decision
  switch (intent.audience.kind) {
    case "people":
      return intent.audience.emails.map((email) => ({ principal: `user:${email.toLowerCase()}`, permissions, expiresAt }));
    case "organization":
      return [{ principal: `domain:${intent.audience.domain}`, permissions, expiresAt }];
    case "anyone-with-link":
      return [{ principal: "link:bearer", permissions, expiresAt }];
  }
}

export function describe(intent: ShareIntent, now: Date): string {
  const who =
    intent.audience.kind === "people"
      ? intent.audience.emails.length === 1
        ? intent.audience.emails[0]
        : `${intent.audience.emails.length} people you named`
      : intent.audience.kind === "organization"
        ? `Anyone signed in with an @${intent.audience.domain} account`
        : "Anyone who has the link, including people outside your company,";
  const until =
    intent.expiresInDays === null
      ? "until you turn it off"
      : `until ${new Date(now.getTime() + intent.expiresInDays * 86_400_000).toDateString()}`;
  return `${who} can ${ACCESS_VERB[intent.access]} "${intent.documentTitle}" ${until}.`;
}

export type Friction =
  | { kind: "none" }
  | { kind: "confirm"; message: string }
  | { kind: "retype-title"; message: string };

export function frictionFor(intent: ShareIntent, sensitivity: Sensitivity): Friction {
  const external = intent.audience.kind === "anyone-with-link";
  if (sensitivity === "confidential" && external) {
    return { kind: "retype-title", message: "This document is confidential. Type its title to share it outside the company." };
  }
  if (external && (intent.access === "edit" || intent.expiresInDays === null)) {
    return { kind: "confirm", message: "Anyone with this link will have access. Share anyway?" };
  }
  return { kind: "none" }; // sharing with named colleagues needs no ceremony
}
```

El servicio usa esas funciones auxiliares para mostrar primero la vista previa y confirmar después. La verificación de confirmación se ejecuta en el servidor, así que un cliente no puede saltársela.

```typescript
interface DocumentStore {
  sensitivityOf(documentId: string): Promise<Sensitivity>;
  replaceAcl(documentId: string, entries: AclEntry[]): Promise<void>;
}

declare const documents: DocumentStore;

export async function previewShare(intent: ShareIntent) {
  const now = new Date();
  const sensitivity = await documents.sensitivityOf(intent.documentId);
  return { sentence: describe(intent, now), friction: frictionFor(intent, sensitivity) };
}

export async function commitShare(intent: ShareIntent, confirmation: { confirmed: boolean; typedTitle?: string }): Promise<void> {
  const friction = frictionFor(intent, await documents.sensitivityOf(intent.documentId));
  if (friction.kind === "confirm" && !confirmation.confirmed) throw new Error("Confirmation required.");
  if (friction.kind === "retype-title" && confirmation.typedTitle?.trim() !== intent.documentTitle) {
    throw new Error("The title you typed does not match.");
  }
  await documents.replaceAcl(intent.documentId, toAcl(intent, new Date()));
}

// The dialog opens with the safe, common choice already selected.
export function defaultIntent(documentId: string, documentTitle: string, colleagues: string[]): ShareIntent {
  return { documentId, documentTitle, audience: { kind: "people", emails: colleagues }, access: "comment", expiresInDays: null };
}
```

Con este diseño, la gerente de producto elige tres nombres y «puede comentar», ve «3 people you named can view and comment on »Q3 forecast« until you turn it off.» (las tres personas que nombraste pueden ver y comentar el pronóstico hasta que lo desactives) y hace clic en compartir sin ningún aviso. Solo la combinación rara y arriesgada (un documento confidencial abierto a cualquiera con el enlace) cuesta un esfuerzo real, y ese esfuerzo es del tipo que hace que las personas se detengan a leer.

## Cuándo usarlo

- Cualquier control de seguridad que las personas usuarias comunes configuran o con el que interactúan: compartir, permisos, autenticación, configuración de privacidad, advertencias.
- Consolas de administración donde quienes operan definen políticas bajo presión de tiempo.
- APIs de seguridad para quienes desarrollan, donde la «persona usuaria» es una programadora que elige entre una función segura y una insegura.
- Lugares donde ves rodeos: contraseñas compartidas, verificaciones desactivadas, reglas generales de «permitir todo». Son evidencia de que el mecanismo no es aceptable para sus personas usuarias.

## Cuándo no usarlo

- Como pretexto para quitar controles que protegen a terceros. Hacer cómoda una acción peligrosa para una persona usuaria puede ser inaceptable para todas las demás.
- Donde la regulación o la seguridad física exigen un procedimiento específico y deliberado, como una solicitud de cambio firmada. Haz claro el procedimiento, pero no lo escondas.
- Como pretexto para simplificar y eliminar la precisión que necesitan quienes administran con experiencia. Ofréceles una vista avanzada.
- Cuando la «usabilidad» es una excusa para saltarse un control por completo. El principio pide protección usable, no menos protección.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las personas usan el mecanismo correctamente en lugar de esquivarlo | Los modelos de intenciones ocultan detalles que algunas personas quieren |
| Menos errores de configuración y concesiones demasiado amplias | Traducir intenciones a mecanismos es más código que probar |
| Las advertencias conservan su sentido porque son raras | Requiere investigación con personas usuarias, no solo ingeniería |
| Las vistas previas en lenguaje claro detectan errores antes de que lleguen a producción | Un vocabulario simplificado puede engañar si la traducción está mal |
| A menudo mejora la seguridad y la productividad a la vez | La fricción proporcional necesita una noción fiable del riesgo |

La tensión central está entre el control y la comprensión. Un mecanismo que expone cada ajuste es preciso y expresivo, y las personas usuarias lo van a configurar mal. Un mecanismo que ofrece unas pocas opciones a nivel de intención es fácil de usar correctamente, y no puede expresar cualquier política. Resuélvela haciendo que las intenciones comunes y seguras no cuesten esfuerzo, manteniendo un camino para expertos en los casos raros, y generando tanto la vista previa como la política que se hace cumplir a partir de la misma fuente para que no puedan contradecirse.

## Notas de implementación

- **Prueba con personas usuarias reales.** El estudio de Whitten y Tygar sobre PGP 5.0 encontró que la mayoría de participantes no pudo firmar y cifrar correctamente un mensaje en 90 minutos, aunque la interfaz parecía buena según los estándares habituales. No vas a encontrar estos fallos leyendo tu propio código.
- **Prefiere mecanismos que eliminen decisiones.** Las passkeys, el [Inicio de sesión único](../inicio-de-sesión-único/) y la renovación automática de certificados eliminan clases enteras de errores en lugar de pedirles a las personas usuarias que los eviten.
- **Retira las políticas que enseñan malos hábitos.** Los cambios de contraseña periódicos obligatorios y las reglas de composición complejas empujan a las personas hacia patrones predecibles; NIST SP 800-63B desaconseja ambas cosas.
- **Haz las advertencias específicas y accionables.** «Este enlace da acceso de edición a cualquiera fuera de Acme» funciona mejor que «¿Estás seguro?».
- **Cuenta los avisos.** Registra con qué frecuencia aparece cada confirmación y con qué frecuencia la aceptan las personas usuarias. Un aviso que se acepta el 99,9 % de las veces probablemente es ruido.
- **Aplícalo también a quienes desarrollan.** Nombra las APIs inseguras para que parezcan inseguras, y haz que la API segura sea la más corta, como en [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/) y [Seguro por defecto](../seguro-por-defecto/).

## Usos conocidos

- Las passkeys, construidas sobre los estándares FIDO2 y WebAuthn y admitidas por los principales fabricantes de sistemas operativos, reemplazan las contraseñas con un gesto de desbloqueo del dispositivo que además resiste el phishing.
- Let's Encrypt y el protocolo ACME hicieron automático obtener y renovar certificados TLS, lo que eliminó una tarea manual y propensa a errores y ayudó a que HTTPS se convirtiera en la norma.
- El equipo de Google Chrome rediseñó sus advertencias de certificados después de medir cómo respondían las personas usuarias, e informó de mejoras sustanciales en la frecuencia con que les hacían caso (Felt y otros, CHI 2015).
- Muchas plataformas de alojamiento de código te piden escribir el nombre de un repositorio antes de borrarlo, lo que es fricción proporcional para una acción irreversible.
- NIST SP 800-63B alejó sus recomendaciones sobre contraseñas de las reglas de composición y los cambios periódicos, basándose en investigación sobre usabilidad.

## Patrones relacionados

- [Seguro por defecto](../seguro-por-defecto/): hace segura la configuración inicial; la aceptabilidad psicológica mantiene seguras y fáciles todas las interacciones posteriores.
- [Valores predeterminados a prueba de fallos](../valores-predeterminados-a-prueba-de-fallos/): niega el acceso a menos que se conceda, así que la omisión de una persona confundida es segura.
- [Autenticación multifactor](../autenticación-multifactor/): una autenticación más fuerte cuya adopción depende mucho de lo agradable que sea usarla.
- [Inicio de sesión único](../inicio-de-sesión-único/): reduce la fatiga de contraseñas, un fallo clásico de aceptabilidad psicológica.
- [Economía de mecanismos](../economía-de-mecanismos/): un mecanismo más simple es más fácil de entender para las personas usuarias y de verificar para quienes revisan.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): compartir basado en intenciones hace que las concesiones estrechas sean tan fáciles como las amplias.
- [Separación de privilegios](../separación-de-privilegios/): los flujos de aprobación deben ser fáciles de usar con cuidado, o se degradan en sellos automáticos.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, vol. 63, núm. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Alma Whitten y J. D. Tygar, «Why Johnny Can't Encrypt: A Usability Evaluation of PGP 5.0», 8th USENIX Security Symposium, 1999. <https://www.usenix.org/conference/8th-usenix-security-symposium/why-johnny-cant-encrypt-usability-evaluation-pgp-50>
- Anne Adams y Martina Angela Sasse, «Users Are Not the Enemy», *Communications of the ACM*, vol. 42, núm. 12, 1999.
- Cormac Herley, «So Long, and No Thanks for the Externalities: The Rational Rejection of Security Advice by Users», New Security Paradigms Workshop, 2009.
- Lorrie Faith Cranor y Simson Garfinkel (editores), *Security and Usability: Designing Secure Systems That People Can Use*, O'Reilly, 2005.
- Adrienne Porter Felt y otros, «Improving SSL Warnings: Comprehension and Adherence», ACM CHI Conference on Human Factors in Computing Systems, 2015.
- NIST, *Digital Identity Guidelines: Authentication and Authenticator Management*, Special Publication 800-63B. <https://pages.nist.gov/800-63-4/sp800-63b.html>
- Wikipedia, «Usable security». <https://en.wikipedia.org/wiki/Usable_security>
- Wikipedia, «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
