---
title: No inventado aquí
slug: no-inventado-aquí
category: anti-patterns
kind: anti-pattern
summary: Un equipo rechaza productos, bibliotecas o ideas externas porque vinieron de fuera, y construye o conserva los suyos, con costo y riesgo adicionales.
aliases:
  - Síndrome NIH
  - Síndrome de no inventado aquí
  - Not Invented Here
  - NIH Syndrome
  - Not-Invented-Here Syndrome
tags:
  - organizational-culture
  - reuse
  - build-versus-buy
  - dependencies
  - security
related:
  - reinventar-la-rueda
  - efecto-de-plataforma-interna
  - dependencia-del-proveedor
  - sistema-chimenea
  - martillo-de-oro
  - inner-source
  - capa-anticorrupción
  - subdominio-genérico
---
# No inventado aquí

## Resumen

No inventado aquí (NIH, por sus siglas en inglés) es un sesgo organizacional contra las cosas que se originan en otro lugar: bibliotecas de terceros, estándares abiertos, servicios comerciales, el código de otros equipos e incluso las ideas de otros equipos. Bajo el NIH, las soluciones externas se juzgan con un estándar más estricto que las internas, y "eso lo podríamos construir nosotros" termina la mayoría de las discusiones. El resultado es un portafolio de componentes caseros que duplican a la industria, absorben tiempo de ingeniería y por lo general se quedan atrás de lo que el equipo rechazó.

## También conocido como

Síndrome NIH o síndrome de no inventado aquí. El término viene de la gestión de investigación y desarrollo; el estudio de 1982 de Ralph Katz y Thomas J. Allen sobre grupos de proyectos de I+D es el trabajo empírico clásico al respecto. El [no inventado aquí](https://en.wikipedia.org/wiki/Not_invented_here) también aplica dentro de una empresa, cuando un equipo se niega a usar una plataforma o una biblioteca construida por otro.

## Síntomas

- **Versiones internas de herramientas comunes.** Un framework de logging hecho a la medida, un cliente HTTP hecho a la medida, una cola de mensajes interna, un servicio de autenticación casero, cada uno más o menos paralelo a una opción de código abierto o administrada muy conocida.
- **Escrutinio asimétrico.** Las bibliotecas externas deben pasar una larga revisión de licencia, seguridad y mantenimiento, mientras que el código interno de tamaño similar se entrega sin nada de eso.
- **Lenguaje despectivo.** "Su API es fea", "tendríamos que cambiar demasiado", "no confiamos en eso", "lo podemos hacer mejor". Las objeciones específicas son raras; las generales son comunes.
- **Evaluaciones que terminan antes de empezar.** La decisión de construir se tomó antes de que nadie comparara opciones, y la comparación, si la hay, se escribió después para justificarla.
- **Rechazo de las plataformas de otros equipos.** Un equipo de producto construye sus propias herramientas de despliegue en lugar de usar las del equipo de plataforma, y la empresa termina con varias versiones de todo.
- **Bifurcaciones desactualizadas.** Una biblioteca se adoptó una vez, luego se bifurcó y se modificó tanto que ya no puede recibir las correcciones de origen. En efecto, se absorbió y se volvió "nuestra".
- **Resistencia a las ideas externas.** Las prácticas de otras empresas o comunidades se rechazan porque "somos diferentes", sin decir en qué.

## Causas

- **Identidad y orgullo.** Los ingenieros se definen por lo que construyen. Adoptar el trabajo de alguien más puede sentirse como admitir que no pudiste hacerlo, y construir lo tuyo es un trabajo más interesante.
- **Incentivos que premian construir.** Los ascensos, las evaluaciones de desempeño y las charlas en conferencias favorecen lanzar sistemas nuevos sobre integrar los existentes. A nadie lo ascienden por elegir bien una biblioteca.
- **Dolor real del pasado.** Un proveedor quebró, un proyecto de código abierto se abandonó o una dependencia introdujo un incidente de seguridad. La lección se generaliza en "nunca dependas de nadie".
- **Control.** Ser dueño del código significa ser dueño de la hoja de ruta, de las correcciones de bugs y del calendario de publicaciones. Eso es valioso para las capacidades centrales y costoso para todo lo demás.
- **Antigüedad del grupo.** Katz y Allen encontraron que, a medida que los grupos de proyectos de I+D permanecían juntos más tiempo, se comunicaban menos con colegas y fuentes externas, y su desempeño declinaba. Los equipos aislados ven menos de lo que existe en otros lugares.
- **Silos organizacionales.** Los presupuestos, las líneas de reporte y las metas separadas hacen que los equipos sean reacios a depender unos de otros. El resultado es un conjunto de instancias de [Sistema chimenea](../sistema-chimenea/) que resuelven cada una el mismo problema a su manera.

## Consecuencias

- **Esfuerzo duplicado.** El tiempo de ingeniería se va en infraestructura común en lugar del producto. El NIH es la causa más común de [Reinventar la rueda](../reinventar-la-rueda/).
- **Resultados inferiores.** La herramienta interna de un equipo pequeño rara vez iguala a un proyecto que miles de organizaciones usan, prueban y parchan.
- **Exposición de seguridad.** La autenticación, la criptografía y el análisis caseros son fuentes frecuentes de vulnerabilidades. Las bibliotecas bien revisadas cargan una larga historia de correcciones que tu versión no tiene.
- **Mantenimiento para siempre.** Cada componente interno necesita actualizaciones, documentación, soporte de guardia y una persona que lo entienda. Cuando esa persona se va, el componente se vuelve un pasivo.
- **Fricción en la contratación y la incorporación.** Los ingenieros nuevos ya conocen las herramientas estándar de la industria; tienen que aprender las tuyas, y las habilidades que construyen no se transfieren.
- **Aislamiento.** La organización se aleja del ecosistema más amplio: las integraciones, los tutoriales y las reservas de talento suponen las herramientas comunes.
- **Expansión de plataformas.** Llevada lo bastante lejos, una cultura NIH construye sus propias versiones de la base de datos, del motor de flujos de trabajo y del lenguaje de configuración, el [Efecto de plataforma interna](../efecto-de-plataforma-interna/) a escala de empresa.

## Ejemplo

Un equipo necesita verificar los JSON Web Tokens que emite el proveedor de identidad de la empresa. Existe una biblioteca bien mantenida, pero la postura del líder del equipo es "no agregamos dependencias para el código de seguridad; lo escribimos nosotros para saber qué hace". Esto es lo que se escribió.

```typescript
import { createVerify } from "node:crypto";

interface Claims { sub: string; iss: string; aud: string; exp: number; roles: string[] }

// In-house JWT verification, "so we control it".
export function verifyToken(token: string, publicKeyPem: string): Claims {
  const [headerB64, payloadB64, signatureB64] = token.split(".");
  if (!headerB64 || !payloadB64 || signatureB64 === undefined) throw new Error("Malformed token");

  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg: string };
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Claims;

  if (header.alg === "none") return claims; // "for internal test tokens"

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  if (!verifier.verify(publicKeyPem, signatureB64, "base64url")) throw new Error("Bad signature");

  return claims; // expiry, issuer, and audience are "checked by the caller"
}

// Usage in a request handler
// const claims = verifyToken(req.headers.authorization!.slice(7), IDP_PUBLIC_KEY);
```

El código es corto, legible y está roto de formas en que una biblioteca bien revisada no lo estaría. Confía en el propio encabezado `alg` del token y acepta tokens sin firmar, una clase muy conocida de vulnerabilidad de [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token), así que cualquiera puede falsificar un token de administrador poniendo `alg` en `none`. Ignora `exp`, `iss` y `aud`, y deja que cada llamador se acuerde. Fija una sola llave pública, así que la rotación rutinaria de llaves del proveedor de identidad va a causar una caída. Ninguna de estas fue una elección deliberada; fueron el costo de rechazar una implementación que ya se había topado con estos problemas.

## Solución refactorizada

Reemplaza el sesgo con un proceso de decisión. Evalúa las opciones externas con los mismos criterios que aplicas a tu propio código, construye solo donde tengas una razón real y mantén las dependencias externas detrás de una interfaz propia para que la preocupación legítima (el control) quede atendida sin pagar por una reescritura.

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Principal { userId: string; roles: string[] }

// Our interface: the rest of the codebase depends on this, not on the library.
export interface TokenVerifier { verify(token: string): Promise<Principal> }

export class JoseTokenVerifier implements TokenVerifier {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly issuer: string, private readonly audience: string, jwksUrl: string) {
    this.keys = createRemoteJWKSet(new URL(jwksUrl)); // fetches and caches keys, handles rotation
  }

  async verify(token: string): Promise<Principal> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.audience,
      algorithms: ["RS256"], // never taken from the token itself
    });
    return toPrincipal(payload);
  }
}

function toPrincipal(payload: JWTPayload): Principal {
  const roles = Array.isArray(payload.roles) ? payload.roles.filter((r): r is string => typeof r === "string") : [];
  if (!payload.sub) throw new Error("Token has no subject");
  return { userId: payload.sub, roles };
}

// Usage
const verifier: TokenVerifier = new JoseTokenVerifier(
  "https://id.example.com/",
  "orders-api",
  "https://id.example.com/.well-known/jwks.json",
);
// const principal = await verifier.verify(bearerToken);
```

La biblioteca impone la lista de algoritmos permitidos, verifica la expiración, el emisor y la audiencia, y obtiene las llaves rotativas. El equipo sigue siendo dueño de la interfaz `TokenVerifier` y del mapeo a su propio tipo `Principal`, así que cambiar de biblioteca después toca una sola clase. Es la misma idea que una [Capa anticorrupción](../capa-anticorrupción/), aplicada a una dependencia en lugar de a un sistema completo.

Las correcciones organizacionales importan más que cualquier refactorización individual:

1. **Pon por escrito el caso de construir o comprar.** Para cualquier componente interno nuevo, registra las alternativas consideradas y por qué se rechazaron, en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/).
2. **Aplica estándares simétricos.** Si una biblioteca externa debe tener pruebas, una revisión de seguridad y una persona que la mantenga, también el reemplazo interno.
3. **Decide dónde te diferencias.** El diseño guiado por el dominio separa el dominio central de cada [Subdominio genérico](../subdominio-genérico/). Construye el núcleo; compra, toma prestado o adopta el resto.
4. **Premia la integración.** Reconoce a los ingenieros que retiran sistemas internos a favor de los estándar tanto como a quienes lanzan sistemas nuevos.
5. **Comparte internamente.** El [Inner source](../inner-source/) baja la barrera para usar el código de otros equipos al permitirte contribuir a él en lugar de bifurcarlo o reconstruirlo.

El programa Connect and Develop de Procter and Gamble, descrito por Huston y Sakkab en la *Harvard Business Review* (2006), es un caso muy conocido de una empresa que revirtió deliberadamente una cultura NIH buscando la innovación externa como política.

## Cuándo usarlo

Preferir el trabajo interno a veces es lo correcto, y vale la pena nombrar esos casos para que el NIH no se confunda con el criterio:

- **Es tu negocio central.** El ensayo de Joel Spolsky "In Defense of Not-Invented-Here Syndrome" sostiene que si una función es una función central del negocio, deberías hacerla tú, cueste lo que cueste. Una empresa de búsqueda debería ser dueña de su ranking; un estudio de videojuegos, de su motor si el motor es el producto.
- **Ninguna opción externa cumple un requisito estricto.** Restricciones reales de latencia, memoria, licencias, residencia de datos o certificación, verificadas en lugar de supuestas.
- **El riesgo de la dependencia es mayor que el costo de construir.** Una función diminuta y estable quizá no valga un paquete con un gran árbol transitivo y exposición en la cadena de suministro.
- **Independencia estratégica.** Evitar una [Dependencia del proveedor](../dependencia-del-proveedor/) profunda con un solo proveedor para una capacidad crítica puede justificar construir o alojar por cuenta propia, si se entiende el costo.

## Cuándo no usarlo

- **Para las primitivas de seguridad.** La criptografía, el manejo de tokens y el hash de contraseñas deberían venir de implementaciones ampliamente revisadas.
- **Para la infraestructura común.** El logging, los clientes HTTP, las colas, la configuración y las herramientas de CI rara vez son donde un negocio se diferencia.
- **Cuando la objeción es vaga.** "No confiamos en eso" sin un defecto específico, un problema de licencia o una preocupación de mantenimiento es sesgo, no análisis.
- **Cuando otro equipo ya lo construyó.** Reconstruir una plataforma interna porque pertenece a otro departamento desperdicia el dinero de la empresa dos veces.
- **Cuando no puedes asignar personal al mantenimiento.** Construir es la parte barata; ser dueño durante años es la parte cara.

## Patrones relacionados

- [Reinventar la rueda](../reinventar-la-rueda/): el acto que el NIH produce con más frecuencia. El NIH es la actitud; reinventar la rueda es el resultado, que también puede ocurrir por simple desconocimiento de lo que existe.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el NIH en su extremo, que reconstruye la plataforma dentro de la aplicación.
- [Dependencia del proveedor](../dependencia-del-proveedor/): el riesgo opuesto, depender tanto de un proveedor externo que no puedes irte. Las buenas decisiones sopesan ambos.
- [Sistema chimenea](../sistema-chimenea/): sistemas aislados que resuelven cada uno los problemas compartidos a su manera, a menudo producto del NIH organizacional.
- [Martillo de oro](../martillo-de-oro/): los equipos con NIH aplican con frecuencia su propia herramienta interna a cada problema.
- [Inner source](../inner-source/): una práctica organizacional que reduce el NIH interno al abrir el código compartido a las contribuciones.
- [Capa anticorrupción](../capa-anticorrupción/): te permite adoptar una solución externa mientras conservas tu propio modelo y tus interfaces.
- [Subdominio genérico](../subdominio-genérico/): las partes de un sistema donde adoptar soluciones existentes es lo predeterminado.

## Referencias y lecturas adicionales

- Ralph Katz y Thomas J. Allen, "Investigating the Not Invented Here (NIH) Syndrome: A Look at the Performance, Tenure, and Communication Patterns of 50 R&D Project Groups", *R&D Management* 12(1), 1982.
- Joel Spolsky, "In Defense of Not-Invented-Here Syndrome", *Joel on Software*, 2001. <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- Larry Huston y Nabil Sakkab, "Connect and Develop: Inside Procter & Gamble's New Model for Innovation", *Harvard Business Review*, marzo de 2006. <https://hbr.org/2006/03/connect-and-develop-inside-procter-gambles-new-model-for-innovation>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El dominio central frente a los subdominios genéricos, y los argumentos para comprar estos últimos.
- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Cubre Reinvent the Wheel y antipatrones de arquitectura relacionados.
- M. Jones, J. Bradley y N. Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Y. Sheffer, D. Hardt y M. Jones, "JSON Web Token Best Current Practices", RFC 8725, IETF, 2020. Documenta los ataques de confusión de algoritmos y de "none". <https://www.rfc-editor.org/rfc/rfc8725>
- Wikipedia, "Not invented here". <https://en.wikipedia.org/wiki/Not_invented_here>
