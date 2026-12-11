---
title: Snowflake Schema
slug: snowflake-schema
category: data
kind: pattern
summary: A dimensional model whose dimension tables are normalized into chains of smaller lookup tables, trading simpler maintenance and less redundancy for more joins at query time.
aliases:
  - Snowflake model
  - Snowflaked dimensions
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - normalization
related:
  - star-schema
  - slowly-changing-dimension
  - denormalization
  - data-vault
  - extract-transform-load
  - materialized-view
  - medallion-architecture
---

# Snowflake Schema

## Summary

A snowflake schema is a [star schema](../star-schema/) whose dimension tables have been normalized. Instead of one wide `product` dimension that repeats the subcategory and category on every row, the product row points to a subcategory row, which points to a category row. Drawn on a whiteboard, the branching dimension chains around the central fact table look like a snowflake, which is where the name comes from.

## Also known as

Snowflake model; snowflaked dimensions. Ralph Kimball calls the act of normalizing a dimension "snowflaking", and a single, deliberately normalized side table hanging off a dimension an "outrigger".

## Intent

Remove redundancy from the dimension tables of a [dimensional model](https://en.wikipedia.org/wiki/Dimensional_modeling) so that each descriptive attribute, such as a category name or a region manager, is stored once and changed in one place, while keeping the fact table and its grain exactly as they would be in a star schema.

## Problem

Picture the sales mart of a retailer with 400,000 products, 2,000 stores, and a few billion sales lines. The product dimension in a star schema is a single wide table: SKU, product name, brand, subcategory, subcategory buyer, category, category margin target, department, and so on. The store dimension repeats city, state, region, region manager, and country on every store row.

That works until the business reorganizes. Merchandising merges two categories and reassigns 60,000 products. A region gets a new manager. In the wide dimension, every one of those changes is a bulk update across tens of thousands of rows, and if the load job updates half of them before it fails, reports briefly disagree about which category a product belongs to. The same category attributes are copied into a second mart for inventory, and the two copies drift.

A separate pressure comes from the source side. The product catalog in the operational system is already normalized: products, subcategories, categories, and departments are separate tables with their own keys and owners. Flattening them into one dimension means writing and maintaining transformation logic, and the team responsible for the warehouse would rather mirror the source hierarchy than reinvent it.

## Context and forces

- **Redundancy versus join cost.** A flat dimension repeats hierarchy attributes on every row; a normalized one stores them once but costs a join per hierarchy level at query time.
- **Update anomalies.** [Database normalization](https://en.wikipedia.org/wiki/Database_normalization) exists to stop a single fact from being stored in several places that can disagree. Wide dimensions reintroduce that risk.
- **Storage is cheap; dimensions are small.** In most warehouses the fact table is orders of magnitude larger than all the dimensions put together, so the space saved by normalizing dimensions is usually trivial.
- **Business users and BI tools want simple models.** Analysts writing SQL, and semantic layers in tools such as Power BI, behave best when every dimension is one table joined directly to the fact.
- **Shared hierarchies.** Some hierarchies (geography, calendar, organization) are reused by several dimensions and marts; keeping them in one table gives them one owner.
- **Very large or volatile dimensions.** A customer dimension with tens of millions of rows and a frequently changing demographic band can benefit from splitting the volatile part out.

## Solution

Keep the fact table exactly as in a star schema: one row per business event at a declared grain, numeric measures, and foreign keys to dimensions. Then normalize some or all dimensions, typically to [third normal form](https://en.wikipedia.org/wiki/Third_normal_form), along their natural hierarchies. Each level of a hierarchy becomes its own table with a [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key), and each lower level carries a foreign key to the level above.

The participants are:

- **Fact table**: measures at a fixed grain, with foreign keys to the lowest level of each dimension.
- **Base dimension table**: the dimension row the fact references, such as `dim_product` or `dim_store`.
- **Hierarchy tables**: one table per hierarchy level (`dim_subcategory`, `dim_category`, `dim_city`, `dim_region`), each referenced by the level below.
- **Loader**: the [Extract, Transform, Load](../extract-transform-load/) step that resolves or creates each hierarchy row before inserting the base dimension row, so that keys exist top-down.
- **Presentation views** (optional but recommended): views or [materialized views](../materialized-view/) that join each chain back into a flat, star-shaped dimension for analysts.

In practice, few teams snowflake everything. The common, defensible form is partial snowflaking: keep most dimensions flat and normalize only a shared or very large hierarchy into an outrigger.

## Structure

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : "sold on"
    FACT_SALES }o--|| DIM_PRODUCT : "for"
    FACT_SALES }o--|| DIM_STORE : "at"
    DIM_PRODUCT }o--|| DIM_SUBCATEGORY : "belongs to"
    DIM_SUBCATEGORY }o--|| DIM_CATEGORY : "belongs to"
    DIM_STORE }o--|| DIM_CITY : "located in"
    DIM_CITY }o--|| DIM_REGION : "part of"
    FACT_SALES {
        int date_key
        int product_key
        int store_key
        int quantity
        decimal net_amount
    }
    DIM_PRODUCT {
        int product_key
        string sku
        string name
        int subcategory_key
    }
    DIM_CATEGORY {
        int category_key
        string name
        decimal margin_target
    }
```

The fact table in the center is unchanged from a star schema. The date dimension stays flat because calendar attributes never change and are cheap to repeat. Product and store are snowflaked: a query that groups sales by category must walk fact to product to subcategory to category, three joins where a star schema would need one. Changing a category's margin target is a single-row update.

## Example

The TypeScript below shows the two sides that matter: a loader that snowflakes incoming product rows from the catalog system, resolving each hierarchy level top-down, and a query helper that produces the join chain for a category-level sales report. The `Sql` interface stands in for any PostgreSQL-style client.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface CatalogProduct {
  sku: string;
  name: string;
  brand: string;
  subcategory: string;
  category: string;
  categoryMarginTarget: number;
}

class ProductDimensionLoader {
  // Caches natural key -> surrogate key for the duration of one load.
  private readonly categoryKeys = new Map<string, number>();
  private readonly subcategoryKeys = new Map<string, number>();

  constructor(private readonly db: Sql) {}

  async load(products: readonly CatalogProduct[]): Promise<number> {
    let loaded = 0;
    for (const p of products) {
      const categoryKey = await this.categoryKey(p.category, p.categoryMarginTarget);
      const subcategoryKey = await this.subcategoryKey(p.subcategory, categoryKey);
      await this.db.query(
        `INSERT INTO dim_product (sku, name, brand, subcategory_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (sku) DO UPDATE
           SET name = EXCLUDED.name,
               brand = EXCLUDED.brand,
               subcategory_key = EXCLUDED.subcategory_key`,
        [p.sku, p.name, p.brand, subcategoryKey],
      );
      loaded++;
    }
    return loaded;
  }

  private async categoryKey(name: string, marginTarget: number): Promise<number> {
    const cached = this.categoryKeys.get(name);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ category_key: number }>(
      `INSERT INTO dim_category (name, margin_target) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET margin_target = EXCLUDED.margin_target
       RETURNING category_key`,
      [name, marginTarget],
    );
    if (!row) throw new Error(`could not resolve category ${name}`);
    this.categoryKeys.set(name, row.category_key);
    return row.category_key;
  }

  private async subcategoryKey(name: string, categoryKey: number): Promise<number> {
    const cacheKey = `${categoryKey}/${name}`;
    const cached = this.subcategoryKeys.get(cacheKey);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ subcategory_key: number }>(
      `INSERT INTO dim_subcategory (name, category_key) VALUES ($1, $2)
       ON CONFLICT (name, category_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING subcategory_key`,
      [name, categoryKey],
    );
    if (!row) throw new Error(`could not resolve subcategory ${name}`);
    this.subcategoryKeys.set(cacheKey, row.subcategory_key);
    return row.subcategory_key;
  }
}

interface CategorySales {
  category: string;
  region: string;
  net_amount: string; // numeric columns arrive as strings from most drivers
}

async function salesByCategoryAndRegion(db: Sql, fromDate: string, toDate: string) {
  return db.query<CategorySales>(
    `SELECT c.name AS category, r.name AS region, SUM(f.net_amount) AS net_amount
     FROM fact_sales f
     JOIN dim_date d         ON d.date_key = f.date_key
     JOIN dim_product p      ON p.product_key = f.product_key
     JOIN dim_subcategory sc ON sc.subcategory_key = p.subcategory_key
     JOIN dim_category c     ON c.category_key = sc.category_key
     JOIN dim_store s        ON s.store_key = f.store_key
     JOIN dim_city ci        ON ci.city_key = s.city_key
     JOIN dim_region r       ON r.region_key = ci.region_key
     WHERE d.calendar_date BETWEEN $1 AND $2
     GROUP BY c.name, r.name
     ORDER BY net_amount DESC`,
    [fromDate, toDate],
  );
}

// Usage: nightly load, then a report.
async function nightly(db: Sql, catalog: () => Promise<CatalogProduct[]>) {
  const loader = new ProductDimensionLoader(db);
  const count = await loader.load(await catalog());
  console.log(`loaded ${count} products`);

  const rows = await salesByCategoryAndRegion(db, "2026-11-01", "2026-11-30");
  for (const r of rows) console.log(r.category, r.region, Number(r.net_amount).toFixed(2));
}
```

Notice the cost on both sides. The loader must create parents before children and cache their keys, which a flat dimension never needs. The report needs seven joins; the equivalent star schema query needs three. The benefit is just as visible: when merchandising changes a category's margin target, one row in `dim_category` changes and every product inherits it.

## When to use

- A hierarchy is shared by several dimensions or marts (geography used by store, customer, and supplier dimensions) and you want one owner and one copy.
- A dimension is very large and a small group of its attributes changes often; splitting those attributes into an outrigger keeps [Slowly Changing Dimension](../slowly-changing-dimension/) history from multiplying the big table.
- Your warehouse engine or OLAP tool is designed around normalized hierarchies, and its cube or semantic layer flattens them for users anyway.
- You expose flattened views to analysts and keep the snowflaked tables as an internal, integration-friendly layer.
- Hierarchy attributes are edited by people (for example a planning team maintaining category targets) and must change consistently and immediately.

## When to not use

- Analysts and BI tools query the tables directly. Extra joins make SQL harder to write, easier to get wrong, and harder for tools to model.
- The main goal is query speed on a columnar warehouse. Modern engines handle wide, repetitive dimension columns very efficiently through compression, so the redundancy you remove costs almost nothing.
- The only motivation is saving space. Dimensions are small next to facts; the savings rarely matter.
- Your hierarchies are ragged or change shape (products that skip a subcategory level). Rigid level tables fit them poorly; a bridge table or a flattened path column is usually better.
- You need history across the whole hierarchy. Tracking type 2 changes at every level of a snowflake makes point-in-time joins considerably harder than in a flat dimension.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each hierarchy attribute is stored once, so updates are single-row and consistent | More joins per query, and more ways to write a wrong one |
| Mirrors normalized source systems, simplifying some loads | Loads must respect parent-before-child order and resolve keys level by level |
| Shared hierarchies get one owner across marts | Harder for business users and BI semantic layers to understand |
| Smaller dimension tables | Space savings are usually negligible next to fact tables |
| Volatile attributes can be isolated in outriggers | Point-in-time history across several levels gets complicated |

The central tension is between the integrity that normalization buys and the usability that dimensional modeling exists to provide. Kimball's long-standing advice is to resist snowflaking because a dimensional model is for people to query, and modern columnar engines make the performance argument for normalizing dimensions weak. Normalize when a specific hierarchy has a real ownership or change-management problem, and hide the result behind flat views so that the model users see is still a star.

## Implementation notes

- **Snowflake partially.** Normalize the one or two hierarchies that justify it; leave date, small code tables, and junk dimensions flat.
- **Publish flat views.** Create a view or materialized view per dimension that joins the chain back together. Point BI tools at those views.
- **Load top-down, key bottom-up.** Upsert parent levels first, cache their surrogate keys for the batch, and only then insert children. Make every step idempotent so a rerun after failure is safe.
- **Watch history semantics.** If a subcategory moves to a new category and you want reports "as it was", decide whether the history lives on the base dimension (type 2 on product) or on the hierarchy table. Mixing both is a common source of double counting.
- **Check the optimizer.** Most warehouses recognize star joins and optimize them; check query plans for snowflake chains, especially on engines without good join reordering.
- **Test with known totals.** A missing hierarchy row turns an inner join into silently dropped facts. Reconcile fact totals with and without the snowflake joins in automated tests.

## Known uses

- The snowflake schema is a standard option in relational OLAP (ROLAP) engines; Microsoft SQL Server Analysis Services multidimensional models support dimensions built from several related tables.
- Data warehouse platforms such as Snowflake, Amazon Redshift, Google BigQuery, and Azure Synapse Analytics all run snowflake schemas, though their documentation generally steers users toward star schemas for BI workloads.
- Microsoft's Power BI guidance describes snowflake dimensions and recommends flattening them into single model tables for reporting.

## Related patterns

- [Star Schema](../star-schema/): the denormalized starting point; a snowflake is a star with some dimensions normalized.
- [Denormalization](../denormalization/): the opposite move, which presentation views apply to turn a snowflake back into a star.
- [Slowly Changing Dimension](../slowly-changing-dimension/): history tracking that becomes harder when a dimension spans several tables.
- [Data Vault](../data-vault/): another normalized warehouse model, aimed at integration and auditability rather than querying.
- [Extract, Transform, Load](../extract-transform-load/): the load process that must resolve hierarchy keys in order.
- [Materialized View](../materialized-view/): a way to serve flattened dimensions without giving up the normalized storage.
- [Medallion Architecture](../medallion-architecture/): in a lakehouse, star or snowflake marts typically live in the gold layer.

## References and further reading

- Ralph Kimball and Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3rd edition, Wiley, 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- Kimball Group, "Snowflaked Dimensions", Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/>
- Kimball Group, "Outrigger Dimensions", Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/outrigger-dimension/>
- W. H. Inmon, *Building the Data Warehouse*, 4th edition, Wiley, 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Microsoft, "Understand star schema and the importance for Power BI", Microsoft Learn. <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia, "Snowflake schema". <https://en.wikipedia.org/wiki/Snowflake_schema>
- Wikipedia, "Star schema". <https://en.wikipedia.org/wiki/Star_schema>
- Joe Reis and Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022. Chapter 8 compares Inmon, Kimball, and Data Vault modeling.
