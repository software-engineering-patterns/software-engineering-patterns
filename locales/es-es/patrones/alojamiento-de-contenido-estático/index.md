---
title: Alojamiento de contenido estático
slug: alojamiento-de-contenido-estático
category: cloud
kind: pattern
summary: Sirve los archivos que no cambian por solicitud (scripts, hojas de estilo, imágenes, descargas, sitios estáticos completos) directamente desde un almacenamiento de objetos y una red de distribución de contenido en lugar de desde tus servidores de aplicaciones.
aliases:
  - Alojamiento de sitios web estáticos
  - Descarga de recursos estáticos
  - Static Content Hosting
  - Static Website Hosting
  - Static Asset Offloading
tags:
  - cloud
  - performance
  - cost
  - content-delivery
  - caching
related:
  - clave-de-valet
  - descarga-en-la-pasarela
  - caché-lateral
  - backends-para-frontends
  - compila-una-vez-despliega-muchas
  - escalado-automático
  - geodo
---
# Alojamiento de contenido estático

## Resumen

El alojamiento de contenido estático saca de tus servidores de aplicaciones los archivos que son iguales para cada persona usuaria (bundles de JavaScript, CSS, fuentes, imágenes, vídeo, documentos o un sitio completo precompilado) y los lleva a un servicio de almacenamiento que los sirve directamente por HTTP, normalmente detrás de una red de distribución de contenido. Tu cómputo entonces atiende solo las solicitudes que necesitan que se ejecute código. Pagas menos, las páginas cargan más rápido, y un pico de tráfico sobre una imagen de marketing ya no compite por CPU con el checkout.

## También conocido como

Alojamiento de sitios web estáticos (Static Website Hosting, los nombres de la funcionalidad en Azure y Amazon S3), descarga de recursos estáticos (Static Asset Offloading). El enfoque más amplio de «Jamstack» construye un sitio completo de esta forma y llama a APIs desde el navegador para todo lo dinámico.

## Intención

Entregar los recursos que no cambian desde una infraestructura construida para ese trabajo, cerca de la persona usuaria, para que los servidores de aplicaciones gasten su capacidad solo en el trabajo que necesita lógica de aplicación.

## Problema

Imagina una tienda en línea cuyos servidores Node.js generan las páginas de productos y también sirven `/assets/*`: un bundle de JavaScript de 900 KB, unos cientos de fotos de productos por categoría, fuentes web y una guía de tallas en PDF. Cada vista de página dispara entre 40 y 60 solicitudes de recursos. En un día normal los servidores aguantan, pero cada solicitud de un recurso todavía retiene una conexión, lee un archivo del disco o de la memoria y empuja bytes por la misma interfaz de red que lleva el tráfico de la API.

Luego sale una campaña por correo a las 9:00 a.m. El tráfico se multiplica por diez en minutos. El [Escalado automático](../escalado-automático/) agrega instancias, pero la mayor parte de la carga nueva son imágenes y scripts, así que estás pagando cómputo de propósito general para copiar archivos. Las personas usuarias en Singapur esperan a que cada recurso cruce el Pacífico desde tu única región. Un despliegue que reemplaza `app.js` en la mitad de los servidores mientras la otra mitad todavía tiene el antiguo produce unos minutos de páginas rotas, porque el HTML de un servidor hace referencia a un bundle que el siguiente servidor no tiene.

Nada de este trabajo necesita tu código. Necesita almacenamiento, ancho de banda y cachés colocadas cerca de las personas usuarias.

## Contexto y fuerzas

- **La mayoría de los bytes son estáticos.** En una aplicación web típica, los recursos dominan los bytes transferidos y el número de solicitudes, mientras que las respuestas dinámicas son pequeñas.
- **El cómputo es caro por byte.** Las instancias de aplicación cuestan mucho más por gigabyte servido que el almacenamiento de objetos más una [red de distribución de contenido](https://en.wikipedia.org/wiki/Content_delivery_network) (CDN).
- **La latencia es distancia.** Una CDN sirve desde ubicaciones en el borde cerca de la persona usuaria; una sola región de origen no puede.
- **Los despliegues deben ser atómicos desde la perspectiva de la persona usuaria.** El HTML y los recursos a los que hace referencia deben mantenerse consistentes a lo largo de una publicación.
- **La caché corta en ambos sentidos.** Las vidas de caché largas hacen la entrega barata y rápida, pero hacen que los errores perduren en los navegadores y en las cachés del borde.
- **Parte del contenido «estático» es privado.** Las facturas y las descargas pagadas son archivos que no cambian y que todavía necesitan autorización.
- **Dos orígenes complican al navegador.** Los dominios separados traen preguntas de intercambio de recursos de origen cruzado (CORS), alcance de las cookies y Content Security Policy.

## Solución

Publica los archivos estáticos en un servicio de almacenamiento que pueda responder solicitudes HTTP por sí mismo, y pon una CDN al frente. Haz que la aplicación emita URLs que apunten a la CDN en lugar de a sí misma. Dale a cada recurso compilado un nombre de archivo con un hash de su contenido para que pueda guardarse en caché durante un año y nunca invalidarse, y mantén el pequeño conjunto de documentos de entrada (`index.html`, un manifiesto) con vidas de caché cortas.

Participantes:

- **Pipeline de compilación**: produce los artefactos estáticos y marca sus nombres de archivo con un hash de su contenido.
- **Origen de almacenamiento**: un almacén de objetos o un host de sitios web estáticos (sitios web estáticos de Azure Blob Storage, Amazon S3, Google Cloud Storage) que guarda los archivos.
- **CDN**: guarda en caché las respuestas en ubicaciones del borde, termina TLS, comprime y protege el origen.
- **Aplicación**: sirve solo las respuestas dinámicas y genera las URLs de los recursos a partir de un manifiesto que mapea los nombres lógicos a los nombres con hash.
- **Cliente**: el navegador o la app, que obtiene los recursos directamente de la CDN.

## Estructura

```mermaid
flowchart LR
    Build[Build pipeline] -->|upload hashed files| Store[(Object storage origin)]
    Build -->|publish manifest| App[Application servers]
    User[Browser] -->|HTML and API calls| App
    User -->|scripts, styles, images| CDN[CDN edge]
    CDN -->|cache miss| Store
    App -->|HTML with CDN URLs| User
```

La compilación sube primero los recursos marcados al almacenamiento, luego publica el manifiesto que usa la aplicación para generar las URLs. El navegador le pide a la aplicación solo el HTML y los datos de la API; cada otra solicitud va al borde de la CDN más cercano, que obtiene del almacenamiento ante un fallo y luego sirve desde la caché. Como los nombres de los recursos cambian cada vez que cambia el contenido, las publicaciones antigua y nueva pueden coexistir en el almacenamiento, y una página nunca hace referencia a un archivo que no está ahí.

## Ejemplo

El lado de la aplicación tiene dos trabajos: subir los recursos con los metadatos correctos durante la compilación, y generar URLs que apunten a la CDN en tiempo de ejecución. Este paso de compilación en TypeScript recorre el directorio de salida, aplica un hash a cada archivo, lo sube con una política de caché inmutable y escribe el manifiesto al final.

```typescript
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export interface ObjectStore {
  put(key: string, body: Buffer, headers: { contentType: string; cacheControl: string }): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".json": "application/json",
};

const IMMUTABLE = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=60, must-revalidate";

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

export async function publishAssets(distDir: string, store: ObjectStore, release: string): Promise<Record<string, string>> {
  const manifest: Record<string, string> = {};

  for await (const file of walk(distDir)) {
    const logical = path.relative(distDir, file).split(path.sep).join("/");
    const body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 12);
    const key = `assets/${logical.slice(0, logical.length - ext.length)}.${hash}${ext}`;

    // Content-addressed keys never change meaning, so skip files already uploaded.
    if (!(await store.exists(key))) {
      await store.put(key, body, {
        contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
        cacheControl: IMMUTABLE,
      });
    }
    manifest[logical] = key;
  }

  // The manifest goes last: nothing references new files until they all exist.
  const manifestBody = Buffer.from(JSON.stringify(manifest, null, 2));
  await store.put(`manifests/${release}.json`, manifestBody, { contentType: CONTENT_TYPES[".json"], cacheControl: SHORT });
  return manifest;
}
```

En tiempo de ejecución, la aplicación carga el manifiesto de su publicación y convierte los nombres lógicos en URLs de la CDN. Una entrada faltante falla de forma ruidosa en desarrollo en lugar de producir un enlace roto en producción.

```typescript
export class AssetUrls {
  constructor(
    private readonly cdnBaseUrl: string,
    private readonly manifest: Readonly<Record<string, string>>,
  ) {}

  static async load(cdnBaseUrl: string, release: string): Promise<AssetUrls> {
    const response = await fetch(new URL(`manifests/${release}.json`, cdnBaseUrl));
    if (!response.ok) throw new Error(`Asset manifest for ${release} not found: HTTP ${response.status}`);
    return new AssetUrls(cdnBaseUrl, (await response.json()) as Record<string, string>);
  }

  url(logicalPath: string): string {
    const key = this.manifest[logicalPath];
    if (!key) throw new Error(`Unknown asset "${logicalPath}"; was it included in the build?`);
    return new URL(key, this.cdnBaseUrl).toString();
  }
}

// Usage in a product page renderer
const assets = await AssetUrls.load("https://static.shop.example/", process.env.RELEASE_ID ?? "dev");

export function renderProductPage(product: { name: string; imagePath: string }): string {
  return `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="${assets.url("styles/main.css")}">
    <script type="module" src="${assets.url("js/app.js")}"></script>
  </head>
  <body>
    <h1>${product.name}</h1>
    <img src="${assets.url(product.imagePath)}" alt="${product.name}">
  </body>
</html>`;
}
```

(Un generador real escaparía el HTML de `product.name`; aquí se omite para mantener el enfoque en las URLs.) Del lado de la infraestructura, la cuenta de almacenamiento o el bucket se configura como el origen de la CDN, las lecturas públicas se permiten solo a través de la CDN, la compresión se habilita en el borde y los documentos HTML en sí los sirve la aplicación con `Cache-Control: no-cache` para que una publicación nueva surta efecto en la siguiente carga de página.

## Cuándo usarlo

- Tu aplicación sirve volúmenes significativos de scripts, estilos, imágenes, fuentes, vídeo o descargas.
- Tienes una aplicación de una sola página o un generador de sitios cuya salida son archivos simples más llamadas a la API.
- Las personas usuarias están repartidas entre regiones y la latencia de los recursos aparece en las métricas de carga de las páginas.
- El tráfico tiene picos, y quieres que una CDN absorba los picos en lugar de escalar el cómputo.
- Quieres despliegues donde las versiones antigua y nueva de los recursos coexistan para que las páginas en vuelo sigan funcionando.

## Cuándo no usarlo

- El contenido está personalizado por persona usuaria o por solicitud y no puede guardarse en caché de forma significativa; eso es contenido dinámico, sin importar la extensión del archivo.
- La aplicación es una herramienta interna con un puñado de personas usuarias en una sola red, donde un segundo origen agrega trabajo de configuración y de CORS sin una ganancia medible.
- La regulación o los contratos prohíben poner los archivos en infraestructura del borde de terceros, o exigen que se queden en una jurisdicción que la CDN no puede garantizar.
- Los archivos necesitan una lógica de autorización por solicitud que una URL firmada o un token no puede expresar; sírvelos a través de la aplicación o de un [Guardián](../guardián/).
- El contenido cambia muchas veces por segundo (marcadores en vivo, cotizaciones de bolsa); guardarlo en caché de forma estática agrega desactualización sin ahorrar trabajo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Gran reducción de costes: el almacenamiento y la salida de la CDN son mucho más baratos que el cómputo | Dos destinos de despliegue que deben publicarse en el orden correcto |
| Menor latencia desde ubicaciones del borde cerca de las personas usuarias | La invalidación de la caché es lenta y a veces costosa cuando te equivocas con los nombres |
| Los servidores de aplicaciones conservan capacidad para el trabajo dinámico | Asuntos de origen cruzado: CORS, alcance de las cookies, Content Security Policy |
| La CDN absorbe los picos de tráfico y parte del tráfico de denegación de servicio | Menos control sobre los encabezados, los registros y las páginas de error que el que te da tu propio servidor |
| Las versiones antigua y nueva de los recursos coexisten, así que los despliegues son más seguros | El contenido privado necesita un mecanismo separado, como las URLs firmadas |

La tensión central está entre la capacidad de guardarse en caché y la frescura. El recurso más barato y rápido es uno guardado en caché durante un año en cada borde y en cada navegador, y ese es exactamente el recurso que no puedes arreglar rápido si está mal. Los nombres de archivo con hash del contenido resuelven la mayor parte de la tensión: la URL de un recurso cambia cada vez que cambian sus bytes, así que nunca necesitas invalidarlo, y solo el pequeño conjunto de documentos de entrada se queda con vidas cortas. Donde los equipos salen lastimados es en el terreno intermedio, con nombres sin versión como `/logo.png` guardados en caché durante un día, que se comportan de forma impredecible entre personas usuarias.

## Notas de implementación

- **Sube antes de cambiar.** Sube los recursos, luego el manifiesto, luego despliega la aplicación o el HTML. Invierte el orden en una reversión solo para el manifiesto. Conserva los recursos antiguos durante varias publicaciones; el HTML en caché en los navegadores todavía hace referencia a ellos.
- **Marca con hash todo lo que guardes en caché por mucho tiempo.** Los empaquetadores como Vite, webpack y esbuild emiten nombres de archivo con hash. Combínalos con `Cache-Control: public, max-age=31536000, immutable` (consulta [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111) para las reglas de caché).
- **Fija los tipos de contenido de forma explícita.** Los almacenes de objetos a menudo adivinan mal, y una hoja de estilos servida como `application/octet-stream` con `X-Content-Type-Options: nosniff` no cargará.
- **Cierra el origen.** Permite lecturas solo desde la CDN (identidades de acceso al origen, extremos privados o un encabezado con un secreto compartido) para que nadie se salte la caché ni tu factura de salida de datos.
- **Usa un dominio o una ruta separada a propósito.** Un dominio de recursos sin cookies evita enviar las cookies de sesión con cada solicitud de imagen; una ruta del mismo origen detrás del [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/) evita CORS por completo. Elige uno de forma consciente.
- **Protege la integridad.** Usa hashes de [Subresource Integrity](https://en.wikipedia.org/wiki/Subresource_Integrity) para los scripts cargados desde otro origen y una [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy) que nombre el host de los recursos.
- **Archivos privados.** Para las facturas o las descargas pagadas, mantén privado el contenedor y entrega URLs firmadas de vida corta con la [Clave de valet](../clave-de-valet/).
- **Enrutamiento de aplicaciones de una sola página.** Configura el host para que devuelva `index.html` en las rutas desconocidas (un «documento de respaldo») para que funcionen los enlaces profundos.
- **Prueba la forma desplegada.** Ejecuta una revisión de punta a punta contra el nombre de host de la CDN después de cada publicación, verificando que cada URL del manifiesto devuelva `200` con el tipo de contenido esperado.

## Usos conocidos

- Los sitios web estáticos de Azure Blob Storage y Azure Static Web Apps, normalmente detrás de Azure Front Door o Azure CDN.
- El alojamiento de sitios web estáticos de Amazon S3 detrás de Amazon CloudFront.
- Los buckets de Google Cloud Storage detrás de Cloud CDN.
- Netlify, Vercel, Cloudflare Pages y GitHub Pages, que están construidos alrededor de alojar la salida de compilaciones estáticas en un borde global.
- Los generadores de sitios estáticos como Hugo, Jekyll, Eleventy y Astro, cuya salida está diseñada para este tipo de alojamiento.

## Patrones relacionados

- [Clave de valet](../clave-de-valet/): concede acceso con tiempo limitado a archivos privados en el mismo almacenamiento, para el contenido que es estático pero no público.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): mueve asuntos transversales como TLS y la compresión a una pasarela; una CDN hace esto para el tráfico estático.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): permite que un nombre de host enrute `/assets` al almacenamiento y todo lo demás a la aplicación.
- [Caché lateral](../caché-lateral/): guarda en caché datos que calcula la aplicación; el alojamiento de contenido estático guarda en caché archivos que nunca necesitaron calcularse.
- [Backends para frontends](../backends-para-frontends/): comúnmente se combina con una aplicación de una sola página alojada de forma estática que llama a una API dedicada.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): los mismos artefactos inmutables y marcados con hash pasan por cada entorno.
- [Escalado automático](../escalado-automático/): necesita trabajar menos una vez que el tráfico estático ya no llega al cómputo.
- [Geodo](../geodo/): distribuye globalmente los backends dinámicos, la contraparte de una CDN que distribuye los estáticos.

## Referencias y lecturas adicionales

- Microsoft, «Static Content Hosting pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/static-content-hosting>
- Microsoft, «Static website hosting in Azure Storage», documentación de Azure. <https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-static-website>
- Amazon Web Services, «Hosting a static website using Amazon S3», Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. El catálogo original que describió este patrón.
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9111, «HTTP Caching», IETF, 2022. <https://www.rfc-editor.org/rfc/rfc9111>
- MDN Web Docs, «Cache-Control». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control>
- Steve Souders, *High Performance Web Sites*, O'Reilly, 2007. Reglas tempranas e influyentes sobre las CDN, los encabezados de expiración lejana y los dominios de recursos sin cookies.
- Wikipedia, «Content delivery network». <https://en.wikipedia.org/wiki/Content_delivery_network>
