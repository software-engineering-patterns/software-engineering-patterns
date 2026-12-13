---
title: एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म
slug: एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म
category: data
kind: pattern
summary: पहले कच्चे स्रोत डेटा को लक्ष्य platform में कॉपी करें, फिर उसे वहीं रूपांतरित करें, लक्ष्य के अपने compute और versioned transformation कोड का उपयोग करते हुए।
aliases:
  - एक्सट्रैक्ट लोड ट्रांसफ़ॉर्म
  - निकालें लोड करें रूपांतरित करें
  - ईएलटी
  - Extract
  - Load
  - Transform
  - ELT
tags:
  - data-pipelines
  - data-warehousing
  - analytics-engineering
  - cloud
related:
  - एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड
  - डेटा-लेक
  - डेटा-लेकहाउस
  - मेडेलियन-आर्किटेक्चर
  - चेंज-डेटा-कैप्चर
  - स्टार-स्कीमा
  - मटीरियलाइज़्ड-व्यू
  - स्ट्रीम-प्रोसेसिंग
---
# एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म

## सारांश

Extract, Load, Transform (ELT) क्लासिक pipeline को पुनः क्रमित करता है: आप स्रोतों से डेटा निकालते हैं और उसे लगभग जैसा है वैसा लक्ष्य में load करते हैं, फिर लक्ष्य के अंदर transformations चलाते हैं, आमतौर पर SQL के रूप में, कच्ची tables के ऊपर साफ़ और मॉडल की गई tables बनाने के लिए। कच्चा डेटा उपलब्ध रहता है, इसलिए आप स्रोतों पर वापस गए बिना बाद में मॉडल बदल या जोड़ सकते हैं। ELT cloud warehouses और lakehouses के लिए डिफ़ॉल्ट बना क्योंकि उनका भंडारण सस्ता है और उनका compute लचीला है।

## अन्य नाम

ईएलटी (ELT)। कुछ टीमें in-warehouse transformation काम को “analytics engineering” कहती हैं, उस भूमिका के नाम पर जो dbt जैसे उपकरणों के इर्द-गिर्द विकसित हुई।

## उद्देश्य

डेटा अंदर लाने को उसके अर्थ तय करने से अलग करें, ताकि ingestion सरल और सामान्य हो और सारा व्यावसायिक तर्क versioned, परखने योग्य transformations के रूप में वहाँ चले जहाँ डेटा पहले से है।

## समस्या

एक subscription सॉफ़्टवेयर कंपनी एक रात्रि [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) job चलाती है। एक Python सर्विस billing सिस्टम और उत्पाद डेटाबेस से ग्राहक, subscriptions, और invoices निकालती है, उन्हें एक समर्पित server पर जोड़ती और साफ़ करती है, और warehouse में एक तैयार `monthly_recurring_revenue` table load करती है।

यह कुछ समय तक काम करता रहा। फिर growth टीम अधिग्रहण चैनल द्वारा MRR विभाजित चाहती थी, जो marketing उपकरण में रहता है और कभी निकाला नहीं गया। finance टीम ने पाया कि job छह महीनों से रुकी subscriptions को churned मान रहा था और इतिहास सुधारना चाहती थी। दोनों अनुरोधों का मतलब Python कोड बदलना था जिसे केवल एक इंजीनियर समझता था, एक नया extract जोड़ना, और billing API से आधे वर्ष का डेटा फिर से पढ़कर backfill करना, जो भारी rate-limit करता है। जो विश्लेषक ठीक-ठीक जानते थे कि उन्हें क्या चाहिए वे एक दोपहर में SQL लिख सकते थे, लेकिन उनके पास उसे चलाने के लिए कोई कच्चा डेटा नहीं था: warehouse में केवल अंतिम table थी।

warehouse के पास joins करने के लिए पर्याप्त से अधिक compute था। बाधा यह थी कि कच्चा डेटा कभी उस तक नहीं पहुँचा, और तर्क ऐसी जगह रहता था जिसे विश्लेषक छू नहीं सकते थे।

## संदर्भ और प्रभावी कारक

- **लक्ष्य compute लचीला और पर्याप्त सस्ता है।** आधुनिक columnar warehouses और lakehouses भारी SQL के लिए scale out होते हैं।
- **भंडारण सस्ता है।** हर स्रोत table की कच्ची प्रतियाँ रखना वहनीय है।
- **आवश्यकताएँ pipelines से तेज़ बदलती हैं।** नए प्रश्नों को ऐसा डेटा चाहिए जिसे अभी किसी ने मॉडल नहीं किया।
- **विश्लेषक SQL और व्यवसाय जानते हैं।** उन्हें transformations का स्वामी बनने देना एक hand-off हटाता है।
- **शासन अभी भी मायने रखता है।** लक्ष्य में कच्चे डेटा में व्यक्तिगत डेटा शामिल है और उसे access-नियंत्रित होना चाहिए।
- **अनियंत्रित SQL फैलता है।** संरचना के बिना, सैकड़ों ad hoc views अदस्तावेज़ित तरीक़ों से एक-दूसरे पर निर्भर होते हैं।

## समाधान

pipeline को दो शिथिल रूप से युग्मित भागों में विभाजित करें।

- **Extract और load (EL)।** सामान्य connectors स्रोत tables, API प्रतिक्रियाओं, या इवेंट streams को लक्ष्य के एक कच्चे क्षेत्र में न्यूनतम बदलाव के साथ कॉपी करते हैं: कोई व्यावसायिक तर्क नहीं, बस type mapping और load समय और स्रोत जैसा metadata। loads append-only हैं या एक primary key पर merge होते हैं, अक्सर [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) द्वारा भरे जाते हैं।
- **Transform (T)।** transformation मॉडलों का एक समूह, हर एक एक SQL query (या dataframe कोड) जो कच्चे या पहले के मॉडल पढ़ता है और एक table या view materialize करता है। मॉडल एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) बनाते हैं। वे version-नियंत्रित, code-reviewed, डेटा दावों के साथ परखे गए हैं, और एक orchestrator द्वारा लक्ष्य के अंदर चलाए जाते हैं।

मॉडल आमतौर पर परतबद्ध होते हैं: *staging* मॉडल कच्चे columns का स्रोतों के साथ एक-से-एक नाम बदलते और type देते हैं; *intermediate* मॉडल जोड़ते हैं और व्यावसायिक नियम लागू करते हैं; *mart* मॉडल तैयार तथ्य और dimensions प्रस्तुत करते हैं, अक्सर एक [स्टार स्कीमा](../स्टार-स्कीमा/) के रूप में। उसी परतबंदी को [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/) में bronze, silver, और gold कहा जाता है।

प्रतिभागी हैं स्रोत connectors, कच्चा zone, transformation मॉडल, डेटा tests, वह orchestrator जो मॉडलों को निर्भरता क्रम में चलाता है, और वे उपभोक्ता जो marts पढ़ते हैं। क्योंकि कच्चा डेटा बनाए रखा जाता है, एक तर्क बदलाव एक कोड बदलाव है जिसके बाद प्रभावित मॉडलों का पुनर्निर्माण होता है, फिर से निकालना नहीं।

## संरचना

```mermaid
flowchart LR
    B[Billing API] --> EL[Extract and load connectors]
    P[(Product DB)] --> EL
    M[Marketing tool] --> EL
    subgraph Warehouse
        EL --> RAW[(raw.*)]
        RAW --> STG[staging models]
        STG --> INT[intermediate models]
        INT --> MART[(marts: fct_mrr, dim_customer)]
        TEST[data tests] -.assert.-> STG
        TEST -.assert.-> MART
    end
    MART --> BI[Dashboards and notebooks]
```

connectors बिना व्यावसायिक तर्क के कच्चा डेटा उतारते हैं। उस रेखा के बाद सब कुछ warehouse में होता है: staging मॉडल नाम और types सामान्यीकृत करते हैं, intermediate मॉडल नियम लागू करते हैं, और marts उपभोक्ताओं की सेवा करते हैं। हर परत के बाद tests चलते हैं, और एक विफलता downstream मॉडलों को ख़राब डेटा पर फिर से बनने से रोकती है।

## उदाहरण

नीचे का TypeScript दोनों हिस्से दिखाता है। एक सामान्य loader load metadata के साथ कच्ची JSON पंक्तियाँ उतारता है। एक छोटा runner फिर warehouse के अंदर SQL मॉडलों को निर्भरता क्रम में निष्पादित करता है और हर एक के बाद डेटा tests चलाता है। वास्तविक टीमें अक्सर दूसरे हिस्से के लिए dbt जैसा एक उपकरण उपयोग करती हैं; कोड दिखाता है कि ऐसा उपकरण क्या करता है।

```typescript
interface Warehouse {
  execute(sql: string, params?: unknown[]): Promise<void>;
  queryScalar<T>(sql: string): Promise<T>;
}

// Extract and load: no business logic, only metadata.
export async function loadRaw(wh: Warehouse, source: string, table: string, records: object[]): Promise<number> {
  if (records.length === 0) return 0;
  const loadedAt = new Date().toISOString();
  const rows = records.map((r) => [JSON.stringify(r), source, loadedAt]);
  await wh.execute(
    `insert into raw.${table} (payload, _source, _loaded_at)
     select parse_json(column1), column2, column3::timestamp_tz
     from values ${rows.map(() => "(?, ?, ?)").join(", ")}`,
    rows.flat(),
  );
  return rows.length;
}

interface Model {
  name: string;               // schema-qualified target, for example "marts.fct_mrr"
  dependsOn: string[];
  sql: string;                // a select statement
  tests: { description: string; failingRowsSql: string }[];
}

const models: Model[] = [
  {
    name: "staging.stg_subscriptions",
    dependsOn: [],
    sql: `select payload:id::string as subscription_id,
                  payload:customer::string as customer_id,
                  payload:status::string as status,
                  payload:plan_amount_cents::int as amount_cents,
                  payload:interval::string as billing_interval,
                  _loaded_at
           from raw.billing_subscriptions
           qualify row_number() over (partition by payload:id order by _loaded_at desc) = 1`,
    tests: [{ description: "subscription_id is unique and not null",
      failingRowsSql: "select subscription_id from staging.stg_subscriptions group by 1 having count(*) > 1 or subscription_id is null" }],
  },
  {
    name: "marts.fct_mrr",
    dependsOn: ["staging.stg_subscriptions"],
    // Paused subscriptions are not churned: fixed here, and history rebuilds from raw.
    sql: `select customer_id,
                  sum(case billing_interval when 'year' then amount_cents / 12 else amount_cents end) as mrr_cents
           from staging.stg_subscriptions
           where status in ('active', 'past_due', 'paused')
           group by customer_id`,
    tests: [{ description: "mrr is never negative",
      failingRowsSql: "select * from marts.fct_mrr where mrr_cents < 0" }],
  },
];

function topologicalOrder(all: Model[]): Model[] {
  const byName = new Map(all.map((m) => [m.name, m]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const order: Model[] = [];
  const visit = (m: Model): void => {
    if (done.has(m.name)) return;
    if (visiting.has(m.name)) throw new Error(`cycle at ${m.name}`);
    visiting.add(m.name);
    for (const dep of m.dependsOn) {
      const d = byName.get(dep);
      if (!d) throw new Error(`${m.name} depends on unknown model ${dep}`);
      visit(d);
    }
    visiting.delete(m.name);
    done.add(m.name);
    order.push(m);
  };
  all.forEach(visit);
  return order;
}

export async function runTransformations(wh: Warehouse, all: Model[]): Promise<void> {
  for (const model of topologicalOrder(all)) {
    // Build in a temporary table, test it, then swap, so readers never see a broken model.
    const tmp = `${model.name}__next`;
    await wh.execute(`create or replace table ${tmp} as ${model.sql}`);
    for (const test of model.tests) {
      const failing = await wh.queryScalar<number>(
        `select count(*) from (${test.failingRowsSql.replaceAll(model.name, tmp)})`);
      if (failing > 0) throw new Error(`${model.name}: test failed (${test.description}), ${failing} rows`);
    }
    await wh.execute(`create table if not exists ${model.name} like ${tmp}`); // first run
    await wh.execute(`alter table ${tmp} swap with ${model.name}`);
  }
}

// Usage in a scheduled job
declare const warehouse: Warehouse;
declare function fetchSubscriptionsChangedSince(since: string): Promise<object[]>;

const changed = await fetchSubscriptionsChangedSince("2026-12-10T00:00:00Z");
await loadRaw(warehouse, "billing-api", "billing_subscriptions", changed);
await runTransformations(warehouse, models);
```

loader subscriptions के बारे में कुछ नहीं जानता, यही कारण है कि एक connector दर्जनों स्रोतों की सेवा कर सकता है। सारा अर्थ मॉडलों में रहता है: रुकी-subscription सुधार `marts.fct_mrr` में एक-पंक्ति बदलाव है, किसी भी कोड की तरह reviewed, और अगला run warehouse में पहले से मौजूद कच्चे डेटा से इतिहास फिर से बनाता है। दिखाई गई SQL बोली Snowflake की जैसी है; आकार BigQuery, Redshift, Databricks SQL, या DuckDB पर वही है। test runner मॉडल के नाम को उसकी अस्थायी table से बदलता है, एक सरलीकरण जिसे एक वास्तविक उपकरण उचित संदर्भों के साथ संभालता है।

## कब उपयोग करें

- आपका लक्ष्य एक cloud warehouse या lakehouse है जो कच्चा डेटा सस्ते में संग्रहीत कर सकता है और transformations के लिए compute स्केल कर सकता है।
- आवश्यकताएँ अक्सर बदलती हैं, और आप नए extracts बनाने के बजाय पहले से load किए डेटा से नए प्रश्नों का उत्तर देना चाहते हैं।
- SQL जानने वाले विश्लेषक या analytics इंजीनियर code review और tests के साथ व्यावसायिक तर्क के स्वामी होने चाहिए।
- आपको rate-limited या धीमे स्रोतों को फिर से पढ़े बिना तर्क बदलावों के बाद इतिहास फिर से बनाना है।
- आप off-the-shelf connectors के साथ कई स्रोत ingest करते हैं और चाहते हैं कि ingestion सामान्य रहे।

## कब उपयोग न करें

- नियम या अनुबंध विश्लेषणात्मक platform में कुछ कच्चे डेटा को संग्रहीत करने से मना करते हैं; load से पहले उसे mask करें या गिराएँ, जो कम से कम उन fields के लिए [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) है।
- लक्ष्य डेटा रूपांतरित नहीं कर सकता, या उसका compute दुर्लभ है और latency-संवेदनशील कार्यभारों के साथ साझा है।
- transformations को ऐसा तर्क चाहिए जिसे SQL ख़राब ढंग से व्यक्त करता है, जैसे binary formats parse करना या पंक्ति दर पंक्ति machine learning मॉडल कॉल करना; वह load से पहले या एक अलग engine में करें।
- आपको व्युत्पन्न डेटा पर उप-सेकंड ताज़गी चाहिए; [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/) उपयोग करें, संभवतः उसका output warehouse में load करते हुए।
- डेटा मात्राएँ बहुत छोटी हैं और एक परिचालन replica पर कुछ views काम कर देंगे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कच्चा डेटा बनाए रखा जाता है, इसलिए नए मॉडलों और backfills को फिर से निकालने की ज़रूरत नहीं | कच्चा डेटा, व्यक्तिगत डेटा सहित, अब लक्ष्य में रहता है और शासित होना चाहिए |
| ingestion सामान्य और सरल है; तर्क एक जगह रहता है | लापरवाह मॉडलों के साथ warehouse compute bills तेज़ी से बढ़ सकते हैं |
| transformations SQL हैं, versioned, reviewed, और परखे गए | बड़े मॉडल graphs lineage tooling के बिना समझने में कठिन हो जाते हैं |
| एक अलग server के बजाय लक्ष्य के स्केलेबल engine का उपयोग करता है | transformation कोड को एक platform की SQL बोली से जोड़ता है |
| विश्लेषक सीधे व्यावसायिक तर्क के स्वामी हो सकते हैं और उसे बदल सकते हैं | ख़राब डेटा जाँचे जाने से पहले उतरता है, इसलिए tests को marts को रोकना होगा |

केंद्रीय तनाव लचीलेपन और नियंत्रण के बीच है। ELT हर विकल्प खुला रखता है: कच्चा डेटा वहाँ है, और SQL जानने वाला कोई भी उस पर बना सकता है। वही खुलापन का मतलब है कि कच्चा, असत्यापित, संभवतः संवेदनशील डेटा आपके विश्लेषणात्मक platform में बैठता है, और transformation कोड फैल सकता है। उत्तर ELT का लचीलापन रखना लेकिन संरचना जोड़ना है: कच्चे schemas तक प्रतिबंधित access, एक परतबद्ध मॉडल graph, tests जो promotion रोकते हैं, और प्रति मॉडल लागत निगरानी।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **loaders को मूर्ख रखें।** जिस क्षण एक connector व्यावसायिक नियम लागू करना शुरू करता है, आपके पास तर्क देखने के लिए दो जगहें हैं।
- **load metadata दर्ज करें।** `_source` और `_loaded_at` columns deduplication, debugging, और वृद्धिशील मॉडलों को संभव बनाते हैं।
- **staging में deduplicate करें।** loads अक्सर at-least-once होते हैं; staging परत में प्रति key नवीनतम version चुनें।
- **कच्चे schemas प्रतिबंधित करें।** केवल pipeline और कुछ इंजीनियरों को `raw.*` पढ़ना चाहिए; उपभोक्ता marts पढ़ते हैं।
- **बड़ी tables के लिए वृद्धिशील मॉडल उपयोग करें।** एक अरब-पंक्ति fact table को हर रात फिर से बनाना व्यर्थ है; केवल नए partitions संसाधित करें, और समय-समय पर पूर्ण पुनर्निर्माण निर्धारित करें।
- **बदलने से पहले परखें।** uniqueness, not-null, referential, और accepted-value tests को एक मॉडल को वर्तमान version बदलने से रोकना चाहिए।
- **bill पर नज़र रखें।** प्रति मॉडल queries tag करें और सबसे महँगी की नियमित समीक्षा करें।

## ज्ञात उपयोग

- डीबीटी (data build tool) ने tests और दस्तावेज़ीकरण के साथ SQL-आधारित, version-नियंत्रित ELT मॉडल लोकप्रिय बनाए।
- फ़ाइवट्रैन और Airbyte जैसे प्रबंधित connectors सैकड़ों स्रोतों के लिए extract-और-load आधा लागू करते हैं।
- स्नोफ़्लेक, Google BigQuery, Amazon Redshift, और Databricks SQL सहित cloud warehouses सामान्य ELT लक्ष्य हैं।
- माइक्रोसॉफ़्ट Fabric और Azure Synapse Analytics ELT pipelines का दस्तावेज़ीकरण करते हैं जो एक lake या warehouse में load करती हैं और SQL या Spark के साथ रूपांतरित करती हैं।

## संबंधित पैटर्न

- [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/): मूल क्रम, जो load से पहले रूपांतरित करता है; इसे तब चुनें जब कच्चा डेटा लक्ष्य तक नहीं पहुँचना चाहिए।
- [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/): lakehouses पर ELT के लिए एक परतबंदी परंपरा (bronze, silver, gold)।
- [डेटा लेक](../डेटा-लेक/) और [डेटा लेकहाउस](../डेटा-लेकहाउस/): सामान्य ELT लक्ष्य जो कच्चा डेटा सस्ते में संग्रहीत करते हैं।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): load चरण को लगातार भरने का एक कम-प्रभाव तरीक़ा।
- [स्टार स्कीमा](../स्टार-स्कीमा/): ELT mart मॉडलों के लिए एक सामान्य आकार।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): वह जो हर ELT मॉडल प्रभावी रूप से है, warehouse के अंदर materialized।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): विकल्प जब batch ELT ताज़गी पर्याप्त न हो।

## संदर्भ और आगे पढ़ने के लिए

- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, जो ETL और ELT की गहराई से तुलना करती है। <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- dbt Labs, “What is dbt?”, dbt दस्तावेज़ीकरण। <https://docs.getdbt.com/docs/introduction>
- Microsoft, “Extract, transform, load (ETL)”, Azure Architecture Center, जो ELT को भी कवर करता है। <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013, mart-परत मॉडलिंग के लिए जिस पर ELT अभी भी निर्भर है। <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 10, “Batch Processing”। <https://dataintensive.net/>
- Wikipedia, “Extract, load, transform”। <https://en.wikipedia.org/wiki/Extract,_load,_transform>
- Wikipedia, “Extract, transform, load”। <https://en.wikipedia.org/wiki/Extract,_transform,_load>
