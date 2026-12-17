---
title: Base de datos ocupada
slug: base-de-datos-ocupada
category: anti-patterns
kind: anti-pattern
summary: El procesamiento de la aplicación, como el formato, la construcción de cadenas y las reglas de negocio, se empuja al servidor de la base de datos, que se convierte en el cuello de botella porque es la parte del sistema más difícil de escalar.
aliases:
  - Lógica en la base de datos
  - Base de datos sobrecargada
  - Busy Database
  - Logic in the database
  - Overloaded database
tags:
  - performance
  - databases
  - scalability
  - cloud
related:
  - obtención-innecesaria
  - problema-de-consultas-n-1
  - e-s-conversadora
  - frontend-ocupado
  - vista-materializada
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - caché-lateral
  - capa-de-servicio
---
# Base de datos ocupada

## Resumen

Una base de datos ocupada es una que gasta una gran parte de su CPU, memoria y E/S en trabajo que no es acceso a datos: dar formato a la salida, construir documentos, ejecutar reglas de negocio complejas en procedimientos almacenados o calcular valores que la aplicación podría calcular de forma barata. La base de datos suele ser el componente más caro y menos elástico del sistema, un recurso compartido que escalas hacia arriba y no hacia fuera. Cargarla con trabajo de la aplicación significa que cada persona usuaria espera al único lugar que no puede crecer con facilidad.

## También conocido como

El nombre y la descripción canónica vienen de los antipatrones de rendimiento para aplicaciones en la nube de Microsoft en el Azure Architecture Center. La gente también lo llama «lógica en la base de datos» o «la base de datos como servidor de aplicaciones». No es lo mismo que usar bien una base de datos: filtrar, unir, ordenar y agregar es exactamente para lo que sirve una base de datos. El antipatrón trata del procesamiento que no tiene ninguna razón para estar junto a los datos.

## Síntomas

- **CPU alta en la base de datos con un volumen de datos modesto.** El servidor de la base de datos se mantiene entre el 80 y el 100 % de CPU mientras las tablas son pequeñas y las consultas tocan pocas filas.
- **Consultas caras que devuelven poco.** Las consultas que más tiempo de CPU consumen son las que construyen cadenas, generan documentos XML o JSON, llaman a funciones definidas por el usuario por cada fila o ejecutan bucles procedimentales.
- **Servidores de aplicación casi inactivos.** Las instancias web y de API esperan a la base de datos mientras su propia CPU está infrautilizada. Añadir más instancias de aplicación no mejora el rendimiento y puede empeorarlo.
- **Un rendimiento que se estanca.** Las solicitudes por segundo dejan de subir mucho antes de los límites de la red o de la aplicación, y la latencia sube bruscamente con la concurrencia.
- **Procedimientos almacenados con conocimiento de presentación.** Los procedimientos producen fragmentos de HTML, cadenas de moneda localizadas, archivos CSV o cuerpos de correos.
- **Una capa de base de datos escalada hacia arriba repetidamente.** El equipo ya se pasó a una instancia más grande más de una vez, y cada mejora compra unos cuantos meses.
- **Limitación o límites de DTU (database transaction unit) en las bases de datos gestionadas.** Las bases de datos en la nube informan de errores de límite de recursos o de solicitudes limitadas durante los picos.

## Causas

- **«Mantén la lógica cerca de los datos» aplicado de forma demasiado amplia.** Alguna vez se fomentaron los procedimientos almacenados por rendimiento y seguridad, y ese consejo a veces se estiró para cubrir toda la lógica, incluida la presentación.
- **Reducir los viajes de ida y vuelta de la forma equivocada.** Para evitar la [E/S conversadora](../e-s-conversadora/) o el [Problema de consultas N+1](../problema-de-consultas-n-1/), un equipo mueve todo un flujo de trabajo a un solo procedimiento, incluidas las partes que no necesitan los datos.
- **Equipos y habilidades centrados en la base de datos.** Cuando las personas que mejor conocen el sistema son desarrolladores de bases de datos, la lógica se acumula donde ellos son productivos.
- **Funciones integradas convenientes.** `FOR XML`, `FOR JSON`, `json_build_object`, `to_char`, `string_agg` y las funciones de expresiones regulares hacen que dar formato en SQL sea fácil de escribir, así que se extiende.
- **Triggers para los efectos secundarios.** La lógica de auditoría, desnormalización y notificación implementada como triggers se ejecuta dentro de cada transacción de escritura.
- **Informes sobre la base de datos transaccional.** Las consultas analíticas que recorren rangos grandes comparten el mismo servidor con la captura de pedidos, sensible a la latencia.

## Consecuencias

- **Un solo cuello de botella para escalar.** Las capas de aplicación escalan de forma horizontal con el [Escalado automático](../escalado-automático/). Las bases de datos relacionales suelen escalar de forma vertical, y pasarse a una máquina más grande tiene un techo y un precio que crece más rápido que la capacidad.
- **Contención para todos.** La CPU que se gasta en dar formato a un informe es CPU que no está disponible para la consulta del checkout. Los bloqueos que se retienen durante los procedimientos largos bloquean a otros escritores.
- **Mayor coste.** El cómputo y las licencias de la base de datos suelen ser los más caros por núcleo de todo el stack.
- **Pruebas y despliegues más difíciles.** La lógica en los procedimientos almacenados se versiona, se prueba y se despliega con herramientas distintas a las de la aplicación, y revertirla es incómodo.
- **Observabilidad más débil.** La monitorización del rendimiento de aplicaciones ve una consulta lenta, no qué paso dentro de un procedimiento de 600 líneas es el lento.
- **[Dependencia del proveedor](../dependencia-del-proveedor/).** Los dialectos procedimentales de SQL (T-SQL, PL/pgSQL, PL/SQL) son distintos, así que la lógica escrita en ellos ata la aplicación a un solo motor.

## Ejemplo

Un servicio de facturación muestra las facturas de un cliente como una lista con formato. Alguien movió el formato a SQL «para ahorrar un viaje de ida y vuelta», así que la base de datos construye cadenas para mostrar, localiza la moneda y monta un documento JSON en cada solicitud.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class InvoiceListService {
  constructor(private readonly db: Db) {}

  // Returns a ready-to-send JSON document built entirely by PostgreSQL.
  async listForCustomer(customerId: string, locale: string): Promise<unknown> {
    const [row] = await this.db.query<{ doc: unknown }>(
      `SELECT json_build_object(
          'customer', initcap(c.name),
          'invoices', coalesce(json_agg(json_build_object(
              'number', 'INV-' || lpad(i.number::text, 8, '0'),
              'issued', to_char(i.issued_at, 'FMMonth DD, YYYY'),
              'total',  format_money(i.total_cents, i.currency, $2),
              'status', CASE WHEN i.paid_at IS NOT NULL THEN 'Paid'
                             WHEN i.due_at < now() THEN 'Overdue (' || (now()::date - i.due_at::date) || ' days)'
                             ELSE 'Due ' || to_char(i.due_at, 'Mon DD') END,
              'lines',  (SELECT string_agg(l.description || ' x' || l.quantity, '; ' ORDER BY l.position)
                           FROM invoice_lines l WHERE l.invoice_id = i.id)
            ) ORDER BY i.issued_at DESC), '[]'::json)
        ) AS doc
         FROM customers c
         LEFT JOIN invoices i ON i.customer_id = c.id
        WHERE c.id = $1
        GROUP BY c.id, c.name`,
      [customerId, locale],
    );
    return row?.doc ?? null;
  }
}
// format_money is a PL/pgSQL function with a locale lookup table and per-row string work.
```

Esta consulta es correcta y es un solo viaje de ida y vuelta, que es por qué parecía una mejora. Pero cada fila de factura ejecuta una función de PL/pgSQL, varias conversiones de cadenas y una subconsulta correlacionada con `string_agg`, y la base de datos monta todo el documento JSON en memoria. Bajo carga, la CPU de la base de datos sube mientras las instancias de Node.js que tiene delante están inactivas. Cambiar un formato de fecha requiere una migración de la base de datos, y admitir una configuración regional nueva significa editar una tabla de búsqueda que solo entiende el equipo de bases de datos.

## Solución refactorizada

Deja que la base de datos haga aquello en lo que es buena (seleccionar, unir, filtrar, agregar, ordenar) y que devuelva filas compactas y tipadas. Haz el formato, la localización y el armado de documentos en la capa de aplicación, que puedes escalar hacia fuera de forma barata. La guía de Azure lo dice de forma simple: mueve el procesamiento del servidor de la base de datos a otras capas de la aplicación, pero conserva en la base de datos las operaciones para las que está optimizada.

```typescript
interface InvoiceRow {
  id: string;
  number: number;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  total_cents: number;
  currency: string;
}
interface LineRow { invoice_id: string; description: string; quantity: number }

export interface InvoiceView {
  number: string;
  issued: string;
  total: string;
  status: string;
  lines: string;
}

export class InvoiceQueries {
  constructor(private readonly db: Db) {}

  async invoicesFor(customerId: string, limit = 50): Promise<{ name: string; invoices: InvoiceRow[]; lines: LineRow[] }> {
    const [customer] = await this.db.query<{ name: string }>("SELECT name FROM customers WHERE id = $1", [customerId]);
    if (!customer) throw new Error(`Unknown customer ${customerId}`);
    const invoices = await this.db.query<InvoiceRow>(
      `SELECT id, number, issued_at, due_at, paid_at, total_cents, currency
         FROM invoices WHERE customer_id = $1
        ORDER BY issued_at DESC LIMIT $2`,
      [customerId, limit],
    );
    const lines = invoices.length === 0 ? [] : await this.db.query<LineRow>(
      `SELECT invoice_id, description, quantity FROM invoice_lines
        WHERE invoice_id = ANY($1) ORDER BY invoice_id, position`,
      [invoices.map((i) => i.id)],
    );
    return { name: customer.name, invoices, lines };
  }
}

// Pure formatting, runs on horizontally scaled application instances.
export function toInvoiceViews(invoices: InvoiceRow[], lines: LineRow[], locale: string, now = new Date()): InvoiceView[] {
  const linesByInvoice = Map.groupBy(lines, (l) => l.invoice_id);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const shortDate = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const msPerDay = 86_400_000;

  return invoices.map((inv) => {
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: inv.currency });
    const overdueDays = Math.floor((now.getTime() - inv.due_at.getTime()) / msPerDay);
    const status = inv.paid_at ? "Paid"
      : overdueDays > 0 ? `Overdue (${overdueDays} days)`
      : `Due ${shortDate.format(inv.due_at)}`;
    return {
      number: `INV-${String(inv.number).padStart(8, "0")}`,
      issued: date.format(inv.issued_at),
      total: money.format(inv.total_cents / 100),
      status,
      lines: (linesByInvoice.get(inv.id) ?? []).map((l) => `${l.description} x${l.quantity}`).join("; "),
    };
  });
}

// Usage in a request handler:
// const { name, invoices, lines } = await new InvoiceQueries(db).invoicesFor(customerId);
// res.json({ customer: name, invoices: toInvoiceViews(invoices, lines, req.locale) });
```

(`Map.groupBy` es de ES2024; en entornos de ejecución más antiguos, construye el mapa con un bucle).

La base de datos ahora ejecuta tres búsquedas indexadas que devuelven filas estrechas; nunca analiza una configuración regional ni construye una cadena. El formato es una función pura que puedes probar de forma unitaria con fechas fijas, y añadir una configuración regional es un cambio de código, no una migración. El número de consultas sigue siendo pequeño y constante, así que no cambiaste un antipatrón por la [E/S conversadora](../e-s-conversadora/).

Más allá de mover el formato, revisa las otras fuentes comunes de carga:

- **Informes y paneles:** sírvelos desde una réplica de lectura, una [Vista materializada](../vista-materializada/) o un modelo de lectura separado, como en la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/).
- **Lecturas calientes que rara vez cambian:** pon delante una capa de [Caché lateral](../caché-lateral/) para que las lecturas repetidas nunca lleguen a la base de datos.
- **Efectos secundarios basados en triggers:** reemplázalos con eventos de la aplicación o con [Captura de datos de cambios](../captura-de-datos-de-cambios/), para que la transacción de escritura se mantenga corta.
- **Reglas de negocio en procedimientos:** muévelas a una [Capa de servicio](../capa-de-servicio/) o a un modelo de dominio donde se puedan probar con el resto del código.

Mide antes y después. Usa las propias herramientas de la base de datos (`EXPLAIN ANALYZE` en PostgreSQL, Query Store en SQL Server) para encontrar las consultas con el mayor CPU total, no solo la ejecución individual más lenta, y haz pruebas de carga con una concurrencia realista.

## Cuándo usarlo

Mantener el procesamiento en la base de datos es la decisión correcta en algunas situaciones:

- **Trabajo de conjuntos que reduce los datos.** Filtrar, unir, agrupar y agregar en SQL es más barato que enviar las filas a la aplicación. Sacar un `SUM` de la base de datos es el antipatrón de [Obtención innecesaria](../obtención-innecesaria/), no una cura para este.
- **Reglas de integridad de los datos.** Las restricciones, las claves foráneas y las verificaciones de unicidad pertenecen a la base de datos, porque solo ella las puede imponer a todos los escritores.
- **Operaciones de datos masivas.** Las sentencias grandes `UPDATE ... FROM` o `INSERT ... SELECT` que tocan millones de filas son mucho más rápidas en su lugar que fila por fila a través de la aplicación.
- **Carga baja y predecible.** Una herramienta interna con unas cuantas docenas de personas usuarias sobre una base de datos sobredimensionada nunca va a llegar al cuello de botella; consolidar la lógica en procedimientos puede ser aceptable si el equipo los domina.
- **Fronteras de seguridad.** Algunas organizaciones solo les exponen procedimientos almacenados a las aplicaciones, por auditoría y mínimo privilegio. Mantén delgados esos procedimientos.

## Cuándo no usarlo

- **Formato y presentación.** Las fechas, la moneda, la localización, el HTML y el armado de documentos pertenecen a la aplicación o al cliente.
- **Cómputo pesado de CPU.** Los motores de precios, los modelos de puntuación, el procesamiento de texto y la criptografía escalan mejor en instancias de aplicación sin estado.
- **Lógica que cambia a menudo.** Las reglas de negocio que cambian cada sprint necesitan el pipeline de pruebas y despliegue de la aplicación.
- **Sistemas de procesamiento de transacciones en línea (OLTP) de alta concurrencia.** Cada milisegundo de CPU de la base de datos por solicitud se multiplica por el tráfico pico en la capa menos elástica.
- **Bases de datos compartidas multiinquilino.** El procedimiento pesado de un inquilino degrada a todos, el problema del [Vecino ruidoso](../vecino-ruidoso/).

## Patrones relacionados

- [Obtención innecesaria](../obtención-innecesaria/): el error opuesto; traer datos crudos a la aplicación para filtrarlos o agregarlos. Corrige la base de datos ocupada sin causarlo.
- [Frontend ocupado](../frontend-ocupado/): el mismo problema una capa más arriba, cuando la capa web hace trabajo pesado en los hilos de las solicitudes.
- [E/S conversadora](../e-s-conversadora/) y [Problema de consultas N+1](../problema-de-consultas-n-1/): los problemas de viajes de ida y vuelta que los equipos a veces intentan resolver moviéndolo todo a un solo procedimiento.
- [Vista materializada](../vista-materializada/): precalcula los resultados de consultas caras para que no se vuelvan a calcular en cada solicitud.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa las cargas de trabajo de lectura de la base de datos de escritura.
- [Caché lateral](../caché-lateral/): reduce las lecturas repetidas contra la base de datos.
- [Capa de servicio](../capa-de-servicio/): un hogar para las operaciones de negocio fuera de los procedimientos almacenados.

## Referencias y lecturas adicionales

- Microsoft, «Busy Database antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Microsoft, «Performance antipatterns for cloud applications», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Contexto sobre el escalado de las bases de datos, la replicación y la separación de las cargas de trabajo de lectura.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Habla de dónde debería vivir la lógica de dominio, incluidas las concesiones de los procedimientos almacenados. <https://martinfowler.com/books/eaa.html>
- Baron Schwartz, Peter Zaitsev y Vadim Tkachenko, *High Performance MySQL*, 3.ª edición, O'Reilly Media, 2012. Guía práctica sobre el coste de las consultas, el perfilado y la carga del servidor.
- Documentación de PostgreSQL, «Using EXPLAIN». <https://www.postgresql.org/docs/current/using-explain.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Cubre los antipatrones de estabilidad, los efectos del escalado y la capacidad en los sistemas de producción. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, «Stored procedure». <https://en.wikipedia.org/wiki/Stored_procedure>
