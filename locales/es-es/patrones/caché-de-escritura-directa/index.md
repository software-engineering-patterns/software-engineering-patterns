---
title: Caché de escritura directa
slug: caché-de-escritura-directa
category: data
kind: pattern
summary: Cada escritura va al sistema de registro y a la caché en la misma operación síncrona, para que la caché nunca guarde datos más viejos que la última escritura exitosa.
aliases:
  - Caché con escritura directa
  - Write-Through Cache
  - Write-through caching
tags:
  - caching
  - consistency
  - data-access
  - performance
related:
  - caché-de-lectura-directa
  - caché-de-escritura-diferida
  - caché-lateral
  - control-de-concurrencia-optimista
  - vista-materializada
  - captura-de-datos-de-cambios
---
# Caché de escritura directa

## Resumen

En una caché de escritura directa, una escritura no termina hasta que tanto el sistema de registro como la caché guardan el valor nuevo. Quien llama espera la escritura en la base de datos, luego la caché se actualiza con lo que de verdad se guardó, y solo entonces devuelve la escritura. Las lecturas que siguen encuentran datos frescos en la caché, a costa de escrituras más lentas y una caché que se llena de datos que quizá nunca se lean.

## También conocido como

Caché con escritura directa (write-through caching). En el hardware, el mismo término nombra una política donde una [caché de CPU](https://en.wikipedia.org/wiki/CPU_cache) reenvía cada almacenamiento a la memoria principal de inmediato, a diferencia de una caché de escritura diferida (write-back).

## Intención

Mantener una caché consistente con su almacén de respaldo en cada escritura, para que quienes leen puedan confiar en los valores en caché sin TTL cortos ni un mecanismo de invalidación separado, mientras el sistema de registro sigue siendo la copia durable.

## Problema

Piensa en un servicio de pago que lee el perfil del cliente (dirección de envío, nivel de lealtad, token del método de pago guardado) en cada vista del carrito y en cada paso del pago. Los perfiles se guardan en caché con la [Caché lateral](../caché-lateral/) y un TTL de 10 minutos para mantener tranquila la base de datos.

Una clienta se muda. Actualiza su dirección de envío en la página de la cuenta, luego devuelve de inmediato a su carrito y paga. El servicio de pago lee el perfil de la caché, todavía ve la dirección vieja y envía el pedido a su departamento anterior. Soporte recibe un ticket, y el equipo acorta el TTL a 30 segundos. La carga de la base de datos se triplica, y el error sigue pasando, solo que con menos frecuencia.

Luego el equipo prueba «borrar la entrada de la caché después de actualizar la base de datos». Eso funciona casi siempre, hasta que aparece una condición de carrera: un lector falla, carga la fila vieja, se retrasa por una pausa de recolección de basura, el escritor actualiza la base de datos y borra la clave, y luego el lector retrasado vuelve a escribir la fila vieja en la caché. La dirección desactualizada ahora queda en caché otros 10 minutos.

Lo que quiere el equipo es simple de decir: después de que una escritura tiene éxito, la caché debería contener el valor nuevo. Eso es lo que promete la escritura directa.

## Contexto y fuerzas

- **Las personas usuarias leen sus propias escrituras.** Después de que alguien cambia algo, la siguiente pantalla debe mostrar el cambio.
- **Las lecturas dominan, pero las escrituras importan.** La caché existe para absorber las lecturas, y los datos aun así cambian con la frecuencia suficiente como para que la desactualización sea visible.
- **El sistema de registro debe seguir siendo autoritativo y durable.** Perder una escritura porque solo la tenía la caché es inaceptable aquí.
- **La latencia de escritura tiene algo de margen.** Agregar una actualización de caché a cada escritura, normalmente uno o dos milisegundos, es costeable.
- **Existen escritores concurrentes.** Dos actualizaciones a la misma clave pueden competir, y la caché no debe terminar con la más vieja.
- **La caché puede fallar de forma independiente.** Una caída de la caché no debe corromper los datos ni dejar en silencio entradas desactualizadas durante horas.

## Solución

Enruta cada escritura de datos en caché a través de un solo componente que escribe primero en el sistema de registro y luego actualiza la caché con el resultado guardado, de forma síncrona, antes de reportar el éxito.

Los participantes son:

- **Cliente**: el código que escribe y lee los datos.
- **Caché de escritura directa** (o un repositorio que envuelve una): el único camino para las escrituras. Llama al almacén, luego actualiza la caché.
- **Sistema de registro**: la base de datos que confirma la escritura y asigna una versión o una marca de tiempo.
- **Almacén de caché**: la caché en memoria o remota que guarda las entradas por clave.

Unas cuantas reglas hacen seguro el patrón en la práctica:

1. **Escribe primero en el almacén.** Si la escritura en la base de datos falla, la caché no se toca y quien llama ve el error. Escribir primero en la caché dejaría que quienes leen vean datos que nunca se confirmaron.
2. **Guarda en caché lo que devolvió el almacén.** Usa el registro persistido, incluidos los campos que asigna el servidor como el número de versión y `updatedAt`, no el contenido de la solicitud.
3. **Nunca dejes que una versión más vieja sobrescriba una más nueva.** Dos escritores pueden confirmar en un orden y llegar a la caché en el otro. Una revisión de versión en la actualización de la caché lo impide.
4. **Si falla la actualización de la caché, borra la clave.** Una entrada faltante cuesta una carga; una entrada desactualizada cuesta una respuesta equivocada.

La escritura directa maneja solo el lado de la escritura. Las lecturas todavía necesitan una política para los fallos, que es por lo que casi siempre se combina con una [Caché de lectura directa](../caché-de-lectura-directa/) o con lecturas de caché lateral. Compárala con la [Caché de escritura diferida](../caché-de-escritura-diferida/), que confirma la escritura una vez que la caché la tiene y actualiza el almacén después: escrituras más rápidas, durabilidad más débil. La escritura directa conserva la durabilidad y paga en latencia.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant WT as Write-through cache
    participant DB as System of record
    participant K as Cache store
    C->>WT: save(profile change)
    WT->>DB: UPDATE ... RETURNING version
    DB-->>WT: stored record (version 8)
    WT->>K: set if newer (version 8)
    K-->>WT: ok
    WT-->>C: stored record
    C->>WT: get(customerId)
    WT->>K: get
    K-->>WT: version 8
    WT-->>C: fresh profile
```

El cliente ve una sola operación. Por dentro la base de datos confirma primero y devuelve el registro guardado con su nueva versión. La actualización de la caché usa ese registro y se niega a reemplazar una versión más nueva. Una lectura justo después de la escritura es un acierto de caché con los datos nuevos.

## Ejemplo

La interfaz del almacén de caché incluye una asignación condicional. Para una caché dentro del proceso es una comparación simple; para una caché remota como Redis la implementarías de forma atómica, por ejemplo, con un pequeño script del lado del servidor que compara las versiones antes de escribir.

```typescript
export interface Versioned {
  version: number;
}

export interface CacheStore<V extends Versioned> {
  get(key: string): Promise<V | undefined>;
  setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export class InMemoryCacheStore<V extends Versioned> implements CacheStore<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<V | undefined> {
    const entry = this.entries.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value;
  }

  async setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean> {
    const current = await this.get(key);
    if (current && current.version >= value.version) return false;
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    return true;
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }
}
```

El repositorio es el único camino de escritura para los perfiles de cliente. Escribe en la base de datos, luego en la caché, y se degrada a «borrar» si la caché se porta mal.

```typescript
export interface CustomerProfile extends Versioned {
  customerId: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string };
  loyaltyTier: "standard" | "silver" | "gold";
  updatedAt: string;
}

export type ProfileChange = Partial<Pick<CustomerProfile, "shippingAddress" | "loyaltyTier">>;

export interface ProfileTable {
  find(customerId: string): Promise<CustomerProfile | undefined>;
  // Applies the change with optimistic locking and returns the stored row.
  update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile>;
}

export class CustomerProfileRepository {
  private readonly ttlMs = 30 * 60_000;

  constructor(
    private readonly table: ProfileTable,
    private readonly cache: CacheStore<CustomerProfile>,
    private readonly onCacheError: (error: unknown) => void = console.warn,
  ) {}

  private key(customerId: string): string {
    return `customer-profile:v1:${customerId}`;
  }

  async get(customerId: string): Promise<CustomerProfile | undefined> {
    const key = this.key(customerId);
    const cached = await this.cache.get(key).catch(() => undefined);
    if (cached) return cached;
    const row = await this.table.find(customerId);
    if (row) await this.cache.setIfNewer(key, row, this.ttlMs).catch(this.onCacheError);
    return row;
  }

  async update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile> {
    const stored = await this.table.update(customerId, change, expectedVersion); // system of record first
    const key = this.key(customerId);
    try {
      await this.cache.setIfNewer(key, stored, this.ttlMs);
    } catch (error) {
      this.onCacheError(error);
      await this.cache.delete(key).catch(this.onCacheError); // a miss is better than a stale hit
    }
    return stored;
  }
}

// Usage in the account page handler and in checkout:
export async function changeAddress(
  profiles: CustomerProfileRepository,
  customerId: string,
  address: CustomerProfile["shippingAddress"],
  expectedVersion: number,
) {
  const saved = await profiles.update(customerId, { shippingAddress: address }, expectedVersion);
  return { version: saved.version, address: saved.shippingAddress };
}

export async function shippingAddressForCheckout(profiles: CustomerProfileRepository, customerId: string) {
  const profile = await profiles.get(customerId);
  if (!profile) throw new Error(`No profile for customer ${customerId}`);
  return profile.shippingAddress; // fresh, because every update wrote through
}
```

El argumento `expectedVersion` es [Control de concurrencia optimista](../control-de-concurrencia-optimista/) del lado de la base de datos; la versión que produce es lo que permite que `setIfNewer` ordene correctamente las actualizaciones de la caché. El camino de lectura también usa `setIfNewer`, lo que cierra la condición de carrera del planteamiento del problema: un lector retrasado que tiene la versión 7 no puede sobrescribir la versión 8 que el escritor acaba de guardar en caché.

## Cuándo usarlo

- Las personas usuarias esperan ver sus propios cambios de inmediato, y quieres seguir sirviendo esas lecturas desde la caché.
- Las escrituras son mucho menos frecuentes que las lecturas, así que el trabajo extra por escritura es un costo pequeño en general.
- Todas las escrituras a los datos en caché pasan por código que controlas, así que puedes garantizar que pasen por la caché.
- Los datos tienen una versión natural, un número de secuencia o una marca de tiempo de actualización que puedes usar para ordenar las actualizaciones de la caché.
- Necesitas que el sistema de registro siga siendo en todo momento la copia durable y autoritativa.

## Cuándo no usarlo

- La latencia de escritura es crítica y cada milisegundo en el camino de escritura importa. Considera la [Caché de escritura diferida](../caché-de-escritura-diferida/) si puedes tolerar el riesgo para la durabilidad.
- Los datos se escriben mucho más de lo que se leen, como los registros, las métricas o los rastros de auditoría. Llenarías la caché con entradas que nadie lee.
- Otros sistemas escriben directamente en las mismas tablas (procesos por lotes, SQL de administración, otro servicio). Sus escrituras se saltan la caché; usa [Captura de datos de cambios](../captura-de-datos-de-cambios/) para actualizarla o invalidarla en su lugar.
- El valor en caché es una vista derivada sobre muchas filas, así que una escritura necesitaría recalcular muchas entradas. Una [Vista materializada](../vista-materializada/) encaja mejor.
- Un TTL corto en las lecturas de caché lateral ya da una frescura aceptable. Lo más simple gana.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las lecturas después de las escrituras ven el valor nuevo, sin esperar al TTL | Cada escritura paga la actualización de la caché además de la escritura en la base de datos |
| El sistema de registro sigue siendo durable y autoritativo | La caché se llena con datos escritos que quizá nunca se lean (amplificación de escrituras) |
| Menos fallos después de las actualizaciones, ya que la caché se refresca en lugar de vaciarse | Solo cubre las escrituras que pasan por la caché; las escrituras por fuera dejan entradas desactualizadas |
| Modelo mental simple: la caché refleja la última escritura exitosa | Las escrituras dobles no son atómicas: un fallo entre los dos pasos puede dejar el valor viejo en caché hasta el TTL |
| Se combina de forma natural con la lectura directa para una capa de caché completa | Los escritores concurrentes necesitan versionado para mantener correcto el orden en la caché |

La tensión central está entre la frescura y el costo de mantener dos copias sincronizadas sin una transacción compartida. La escritura directa se acerca a «la caché siempre coincide con la base de datos», pero las dos escrituras siguen siendo operaciones separadas, así que un fallo o una falla de red entre ellas deja una ventana. Conserva un TTL como red de seguridad, borra ante los errores de caché, ordena las actualizaciones por versión y, para los datos escritos fuera de tu servicio, agrega captura de datos de cambios en lugar de confiar en que cada escritor se acuerde de la caché.

## Notas de implementación

- **El orden importa: base de datos, luego caché.** Actualizar primero la caché expone datos sin confirmar, y una confirmación fallida deja una mentira en la caché.
- **Conserva un TTL de todos modos.** La escritura directa reduce la desactualización pero no la elimina. Un TTL acota el daño de una actualización perdida.
- **Usa asignaciones condicionales atómicas en las cachés remotas.** Leer, comparar y escribir desde el cliente tiene condiciones de carrera entre procesos. Haz la comparación dentro del servidor de caché.
- **Considera «actualizar» contra «invalidar».** Borrar la clave al escribir (invalidar al escribir) es más simple y evita guardar en caché datos que nunca se leen, a costa de un fallo en la siguiente lectura. La escritura directa actualiza en el lugar. Muchos equipos empiezan con la invalidación y pasan a la escritura directa para las claves calientes.
- **Decide si guardar en caché en cada escritura o solo las claves calientes.** Para conjuntos de datos grandes, actualiza solo las entradas que ya están en caché, para evitar la amplificación de escrituras.
- **Prueba los caminos de falla.** Simula un tiempo agotado de la caché después de una confirmación exitosa y revisa que la clave termine borrada, no desactualizada.

## Usos conocidos

- Amazon DynamoDB Accelerator (DAX) se describe a sí mismo como una caché de escritura directa: las escrituras van a DynamoDB de forma síncrona, y la caché de elementos se actualiza después.
- La documentación de Amazon ElastiCache describe la escritura directa como una de sus dos principales estrategias de caché, junto con la carga perezosa.
- Las implementaciones de JCache (JSR 107) como Ehcache admiten la escritura directa mediante un `CacheWriter` o un `CacheLoaderWriter` configurado.
- El `MapStore` de Hazelcast funciona en modo de escritura directa cuando su retraso de escritura es cero.
- Las cachés de CPU en muchos diseños de procesadores ofrecen la escritura directa como alternativa a la escritura diferida para algunas regiones de memoria.

## Patrones relacionados

- [Caché de lectura directa](../caché-de-lectura-directa/): el compañero habitual del lado de la lectura; juntos forman una capa de caché completa.
- [Caché de escritura diferida](../caché-de-escritura-diferida/): confirma las escrituras desde la caché y persiste después; más rápida, con un riesgo para la durabilidad que la escritura directa evita.
- [Caché lateral](../caché-lateral/): la aplicación gestiona la caché directamente, normalmente invalidando al escribir en lugar de escribir directamente.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): aporta los números de versión que mantienen en orden las actualizaciones concurrentes de la caché.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): actualiza o invalida las cachés a partir del registro de la base de datos, atrapando las escrituras que se saltan la aplicación.
- [Vista materializada](../vista-materializada/): para los modelos de lectura derivados que una escritura no puede refrescar de forma barata.

## Referencias y lecturas adicionales

- Amazon Web Services, «Caching strategies for Memcached», Amazon ElastiCache User Guide. Compara la carga perezosa y la escritura directa. <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, «Caching Best Practices». <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, «DAX and DynamoDB consistency models», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, «Caching guidance», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Documentación de Ehcache 3.10, «Cache Loaders and Writers». <https://www.ehcache.org/documentation/3.10/writers.html>
- Documentación de Hazelcast, «Working with External Data» (MapStore). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- John L. Hennessy y David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann. El tratamiento estándar de las políticas de escritura directa y escritura diferida en las cachés de hardware.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, «Cache (computing)», sección sobre las políticas de escritura. <https://en.wikipedia.org/wiki/Cache_(computing)>
