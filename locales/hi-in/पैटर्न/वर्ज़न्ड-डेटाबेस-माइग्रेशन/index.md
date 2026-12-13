---
title: वर्ज़न्ड डेटाबेस माइग्रेशन
slug: वर्ज़न्ड-डेटाबेस-माइग्रेशन
category: data
kind: pattern
summary: एक डेटाबेस schema को क्रमांकित बदलाव scripts की एक क्रमित, अपरिवर्तनीय श्रृंखला के ज़रिए विकसित करें, डेटाबेस में एक table के साथ जो दर्ज करती है कि कौन से लागू हो चुके हैं।
aliases:
  - संस्करणित डेटाबेस माइग्रेशन
  - वर्ज़न्ड डेटाबेस माइग्रेशन
  - स्कीमा माइग्रेशन
  - माइग्रेशन-आधारित स्कीमा प्रबंधन
  - बदलाव स्क्रिप्ट
  - Versioned Database Migrations
  - Schema Migrations
  - Migration-Based Schema Management
  - Change Scripts
tags:
  - schema-evolution
  - continuous-delivery
  - devops
  - version-control
related:
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - डिप्लॉयमेंट-पाइपलाइन
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - कंटीन्यूअस-डिलीवरी
  - रोलिंग-डिप्लॉयमेंट
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - डेटाबेस-पर-सर्विस
---
# वर्ज़न्ड डेटाबेस माइग्रेशन

## सारांश

versioned डेटाबेस migrations हर schema बदलाव को एक अद्वितीय, क्रमित version संख्या वाली एक छोटी script के रूप में मानते हैं, application कोड के बगल में version control में रखी। एक migration runner disk पर scripts की तुलना डेटाबेस के अंदर एक इतिहास table से करता है और, क्रम में, ठीक वे लागू करता है जो अनुपस्थित हैं। परिणाम यह है कि हर परिवेश, एक laptop से production तक, वही कदम फिर से चलाकर उसी schema पर पहुँचता है।

## अन्य नाम

स्कीमा माइग्रेशन (schema migrations), माइग्रेशन-आधारित (state-आधारित के विपरीत) स्कीमा प्रबंधन, बदलाव स्क्रिप्ट (change scripts), क्रमांकित migrations। उपकरण नाम सामान्य शब्द बन गए हैं: “Rails migrations”, “Flyway migrations”, “Liquibase changesets”।

## उद्देश्य

डेटाबेस schema को application कोड जितना पुनरुत्पादनीय, समीक्षा योग्य, और deploy योग्य बनाएँ, हर बदलाव को एक अपरिवर्तनीय, क्रमित, स्वचालित रूप से लागू कदम के रूप में दर्ज करके।

## समस्या

आपकी टीम PostgreSQL समर्थित एक ऑर्डर प्रबंधन सर्विस चार परिवेशों में चलाती है: हर developer का laptop, एक साझा test डेटाबेस, staging, और production। schema बदलाव हाथ से होते हैं। एक developer एक SQL client से staging में एक index जोड़ता है, pull request में उसका उल्लेख करता है, और किसी को release के दौरान production में वही statement चलाना होता है।

कुछ महीनों के भीतर:

- production में एक index है जो staging में नहीं, इसलिए एक query जो production में तेज़ है staging में time out होती है और कोई प्रदर्शन रिपोर्ट पुनरुत्पादित नहीं कर सकता।
- एक column का नाम staging में बदला गया लेकिन production में नहीं; release शाम 6 बजे “column does not exist” के साथ विफल होता है।
- एक नए developer का स्थानीय डेटाबेस एक `schema.sql` dump से बना है जो तीन महीने पुराना है, और आधे tests विफल होते हैं।
- कोई नहीं बता सकता कि पिछली तिमाही का release जाते समय schema कैसा दिखता था, इसलिए उस version के विरुद्ध एक bug रिपोर्ट की जाँच नहीं की जा सकती।

application कोड का इतिहास, समीक्षा, और स्वचालित deployment है। schema, जिस पर कोड पूरी तरह निर्भर करता है, में इनमें से कुछ भी नहीं। यही वह समस्या है जिसके लिए [schema migration](https://en.wikipedia.org/wiki/Schema_migration) उपकरण बनाए गए थे।

## संदर्भ और प्रभावी कारक

- **schema और कोड को मेल खाना चाहिए।** हर application version एक विशेष schema version की अपेक्षा करता है।
- **डेटा को बचना चाहिए।** कोड के विपरीत, आप एक डेटाबेस को शुरू से फिर से deploy नहीं कर सकते; बदलावों को मौजूदा डेटा को यथास्थान रूपांतरित करना होगा।
- **परिवेश भटकते हैं।** कोई भी मैनुअल कदम अंततः कहीं छूट जाता है, दोहराया जाता है, या अलग तरह से किया जाता है।
- **बदलावों को समीक्षा चाहिए।** एक schema बदलाव एक table lock कर सकता है या डेटा खो सकता है; यह कोड जितनी जाँच का पात्र है।
- **कई developers समवर्ती रूप से schema बदलते हैं।** उनके बदलावों को एक नियतात्मक क्रम में विलय और लागू होना चाहिए।
- **deploys स्वचालित हैं।** एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) को किसी भी डेटाबेस को बिना किसी मनुष्य के आवश्यक version पर लाने में सक्षम होना चाहिए।

## समाधान

application repository में migration scripts की एक directory रखें। हर script का एक version (एक अनुक्रम संख्या या timestamp), एक छोटा विवरण, और स्वयं बदलाव है: DDL, डेटा सुधार, या दोनों। हर डेटाबेस के अंदर, एक इतिहास table रखें जो दर्ज करती है कि कौन से versions लागू हुए हैं, कब, और किस checksum के साथ।

एक migration runner, deploy समय पर बुलाया गया, निम्नलिखित करता है:

1. एक lock प्राप्त करें ताकि एक समय में केवल एक runner डेटाबेस पर काम करे।
2. अगर इतिहास table मौजूद नहीं है तो उसे बनाएँ।
3. लागू versions पढ़ें और सत्यापित करें कि disk पर उनकी scripts अपरिवर्तित हैं (checksums मेल खाते हैं)। एक संपादित, पहले से लागू migration एक त्रुटि है।
4. हर लंबित migration को version क्रम में लागू करें, आदर्श रूप से हर एक अपने transaction में, उसे उसी transaction में इतिहास table में दर्ज करते हुए।
5. lock छोड़ें और नए version की रिपोर्ट करें।

तीन नियम इसे काम करवाते हैं: migrations कहीं भी साझा लागू होने के बाद **अपरिवर्तनीय** हैं (ग़लतियों को एक नए migration से ठीक करें), **क्रमित** हैं (version क्रम परिभाषित करता है, file timestamp या merge क्रम नहीं), और **स्वचालित** हैं (कोई परिवेश हाथ से नहीं बदला जाता)।

प्रतिभागी हैं:

- **Migration scripts**: versioned, अपरिवर्तनीय बदलाव कदम।
- **इतिहास table**: अपने version का डेटाबेस का अपना रिकॉर्ड।
- **Migration runner**: लंबित scripts लागू करता है और इतिहास मान्य करता है।
- **Deployment pipeline**: नए schema की ज़रूरत वाले कोड को release करने से पहले (या उसके हिस्से के रूप में) runner चलाती है।

यह पैटर्न तंत्र के बारे में है: बदलाव संगत रूप से कैसे लागू होते हैं। यह तय नहीं करता कि एक तोड़ने वाले बदलाव को कैसे अनुक्रमित करें ताकि पुराना और नया कोड सह-अस्तित्व में रह सकें। वह [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) है, जो अपने हर कदम के लिए versioned migrations उपयोग करता है।

## संरचना

```mermaid
flowchart LR
    Repo["Repository<br/>V001__create_orders.sql<br/>V002__add_status.sql<br/>V003__index_customer.sql"] --> Runner["Migration runner"]
    Runner -->|"1. lock and read history"| History[("schema_migrations<br/>V001, V002")]
    Runner -->|"2. apply V003 in a transaction"| DB[("Application schema")]
    Runner -->|"3. record V003 and checksum"| History
    Pipeline["Deployment pipeline"] --> Runner
    Pipeline --> App["Deploy application version"]
```

pipeline deploy हो रहे build की scripts के साथ runner को बुलाती है। runner इतिहास table पढ़ता है, पाता है कि V003 अनुपस्थित है, उसे लागू करता है, और दर्ज करता है। एक नए डेटाबेस के विरुद्ध चलाया गया, वही runner तीनों लागू करता है; तुरंत फिर से चलाया गया, यह कुछ नहीं करता। वह गुण, वही command जहाँ भी चले वही परिणाम देता है, परिवेशों को अभिसरित करता है।

## उदाहरण

वास्तविक projects आमतौर पर एक स्थापित उपकरण उपयोग करते हैं, लेकिन मूल पूरा दिखाने लायक छोटा है। यह runner `V003__index_orders_by_customer.sql` जैसे नाम वाली `.sql` files पढ़ता है, एक PostgreSQL advisory lock से समवर्ती runs के विरुद्ध रक्षा करता है, और अगर एक लागू migration संपादित किया गया है तो आगे बढ़ने से इनकार करता है।

```typescript
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

interface Migration {
  version: number;
  description: string;
  sql: string;
  checksum: string;
}

const FILE_PATTERN = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const LOCK_KEY = 72_340_001; // any constant shared by all runners of this app

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f));
  const migrations = await Promise.all(files.map(async (file) => {
    const [, version, description] = FILE_PATTERN.exec(file)!;
    const sql = await readFile(path.join(dir, file), "utf8");
    return {
      version: Number(version),
      description: description.replaceAll("_", " "),
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    };
  }));
  migrations.sort((a, b) => a.version - b.version);
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version === migrations[i - 1].version) {
      throw new Error(`Duplicate migration version ${migrations[i].version}`);
    }
  }
  return migrations;
}

export async function migrate(pool: pg.Pool, migrations: Migration[]): Promise<number[]> {
  const client = await pool.connect();
  const applied: number[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      checksum    text NOT NULL,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query<{ version: number; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations ORDER BY version",
    );
    const history = new Map(rows.map((r) => [r.version, r.checksum]));
    const onDisk = new Map(migrations.map((m) => [m.version, m]));

    for (const [version, checksum] of history) {
      const m = onDisk.get(version);
      if (!m) throw new Error(`Applied migration V${version} is missing from disk`);
      if (m.checksum !== checksum) throw new Error(`Migration V${version} was edited after it was applied`);
    }

    const latestApplied = Math.max(0, ...history.keys());
    for (const m of migrations) {
      if (history.has(m.version)) continue;
      if (m.version < latestApplied) {
        throw new Error(`V${m.version} is older than applied V${latestApplied}; renumber it`);
      }
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, description, checksum) VALUES ($1, $2, $3)",
          [m.version, m.description, m.checksum],
        );
        await client.query("COMMIT");
        applied.push(m.version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration V${m.version} (${m.description}) failed`, { cause: error });
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
```

deploy कदम इसे नए application version के traffic लेना शुरू करने से पहले चलाता है:

```typescript
// scripts/migrate.ts, run by the deployment pipeline
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const migrations = await loadMigrations(new URL("../migrations", import.meta.url).pathname);
  const applied = await migrate(pool, migrations);
  console.log(applied.length ? `Applied: ${applied.map((v) => `V${v}`).join(", ")}` : "Schema is up to date");
} finally {
  await pool.end();
}
```

एक migration file स्वयं सादा SQL है जिसे एक समीक्षक pull request में पढ़ता है। `V003__index_orders_by_customer.sql` में एक अकेला statement है, `CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at DESC);`, और कुछ नहीं: कोई शर्तें नहीं, कोई परिवेश जाँचें नहीं, कोई “if not exists” guards नहीं जो विचलन छिपाएँ।

runner में तीन निर्णय बाक़ी से अधिक मायने रखते हैं। checksum जाँच “किसी ने इतिहास संपादित किया” को एक मौन विचलन से एक ज़ोरदार विफलता में बदलती है। क्रम-से-बाहर जाँच दो शाखाओं को पकड़ती है जिन दोनों ने V003 चुना या एक शाखा जो एक बाद के version के ship होने के बाद merge हुई (कुछ उपकरण एक विकल्प के रूप में क्रम-से-बाहर लागू करने की अनुमति देते हैं; यह एक जान-बूझकर विकल्प है, डिफ़ॉल्ट नहीं)। और version को बदलाव के उसी transaction में दर्ज करने का मतलब है कि PostgreSQL जैसे लेनदेन संबंधी DDL वाले डेटाबेस पर एक crash एक migration को आधा-दर्ज नहीं छोड़ सकता। MySQL पर, जहाँ अधिकांश DDL अंतर्निहित रूप से commit होता है, हर migration को एक अकेले statement तक रखें ताकि एक विफलता का निदान आसान हो।

## कब उपयोग करें

- एक relational schema वाला कोई भी application जो एक prototype से अधिक समय तक जीता है और एक से अधिक परिवेश में चलता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) का अभ्यास करने वाली टीमें, जहाँ pipeline को मानव कदमों के बिना schema बदलाव deploy करने होंगे।
- कई developers समानांतर में schema बदलते हैं और उन्हें अपने बदलाव नियतात्मक रूप से विलय और क्रमित चाहिए।
- आपको एक audit trail चाहिए कि हर schema बदलाव हर परिवेश में कब पहुँचा।
- संदर्भ डेटा (देश कोड, ऑर्डर status) हर परिवेश में समान होना चाहिए।

## कब उपयोग न करें

- फेंकने योग्य या विशुद्ध रूप से व्युत्पन्न डेटाबेस (caches, search indexes, एक स्रोत से फिर से बनी रिपोर्टिंग replicas); उन्हें migrate करने के बजाय फिर से बनाएँ।
- schemaless भंडार जहाँ application पहले से पुराने document आकार सहन करता है; डेटा migrations अभी भी उपयोगी हो सकते हैं, लेकिन एक पूरा schema इतिहास कम जोड़ता है। एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) के साथ आलसी, read-पर upgrades पर विचार करें।
- जब आपकी टीम दृढ़ता से घोषणात्मक, state-आधारित प्रबंधन पसंद करती है: आप वांछित schema का वर्णन करते हैं और एक उपकरण diff की गणना करता है। वह दृष्टिकोण कुछ टीमों के लिए अच्छा है, हालाँकि डेटा-रूपांतरित करने वाले बदलावों को अभी भी हाथ से लिखे कदम चाहिए।
- अपने आप तोड़ने वाले बदलावों को सुरक्षित बनाने के तरीक़े के रूप में। एक column drop करने वाला migration अभी भी चल रहे version को तोड़ता है; उसके लिए आपको [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर परिवेश उन्हीं कदमों से उसी schema पर अभिसरित होता है | पूरा इतिहास लंबा होता जाता है; नए setups सैकड़ों scripts फिर से चलाते हैं |
| schema बदलाव समीक्षित, versioned, और कोड के साथ released होते हैं | अपरिवर्तनीयता का मतलब है ग़लतियाँ नए migrations से ठीक होती हैं, संपादनों से नहीं |
| deploys को मैनुअल डेटाबेस कदमों की ज़रूरत नहीं | शाखाओं के बीच version टकराव को हल करने के लिए एक परंपरा चाहिए |
| इतिहास table प्रति परिवेश एक audit trail देती है | down migrations अक्सर अपरीक्षित और अविश्वसनीय होते हैं |
| डेटा रूपांतरण उस DDL के बगल में रहते हैं जिसकी उन्हें ज़रूरत है | लंबे चलने वाले migrations deploys को रोक सकते हैं या tables lock कर सकते हैं |

केंद्रीय तनाव एक विश्वसनीय इतिहास और एक सुविधाजनक वर्तमान के बीच है। migrations दर्ज करते हैं कि आप यहाँ कैसे पहुँचे, जो उन्हें कहीं भी लागू करने के लिए विश्वसनीय बनाता है, लेकिन कोई 400 scripts से एक schema नहीं पढ़ सकता। उन्हें पढ़ने और समीक्षा के लिए एक उत्पन्न schema snapshot के साथ जोड़ें, और समय-समय पर पुराने इतिहास को “squash” या “baseline” करें (अधिकांश उपकरण इसका समर्थन करते हैं) जब हर परिवेश एक दिए version से आगे हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **down migrations पर roll-forward पसंद करें।** कई उपकरण आपको प्रति migration एक “down” script लिखने देते हैं। वे शायद ही कभी चलाई जाती हैं और अक्सर ग़लत होती हैं, और वे drop किया डेटा पुनर्स्थापित नहीं कर सकतीं। एक नया सुधारात्मक migration, साथ में backups, आमतौर पर सुरक्षित पथ है।
- **versions के लिए timestamps या एक केंद्रीय counter उपयोग करें।** timestamp versions (`20261211153000`) शाखाओं के बीच टकराव से बचते हैं; क्रमिक संख्याएँ अधिक पठनीय हैं लेकिन merge समय पर संघर्ष हल करने के लिए एक नियम चाहिए।
- **धीमे डेटा migrations अलग करें।** लाखों पंक्तियों पर एक backfill एक deploy-अवरोधक migration में नहीं आता। इसे एक batched job के रूप में चलाएँ, फिर एक अनुवर्ती migration जोड़ें जो बाधाएँ जोड़ता है।
- **locking का ध्यान रखें।** PostgreSQL में `CREATE INDEX CONCURRENTLY` (जो एक transaction के अंदर नहीं चल सकता, इसलिए आपके runner को एक प्रति-migration opt-out चाहिए) या MySQL पर online DDL विकल्प उपयोग करें।
- **pipeline में migrations परखें।** हर migration को staging में एक production-आकार के dataset की एक प्रति पर, और एक ख़ाली डेटाबेस पर भी, लागू करें, ताकि upgrade और नए-install दोनों पथ काम करें।
- **तय करें कि migrations कौन चलाता है।** उन्हें application startup पर चलाना सुविधाजनक है लेकिन instances में होड़ करता है (advisory lock मदद करता है) और boot समय को schema कार्य से जोड़ता है। एक समर्पित pipeline कदम या rollout से पहले एक एकबारगी job अधिक पूर्वानुमेय है।
- **प्रति schema एक स्वामी।** [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) के साथ, हर सर्विस अपने migrations की स्वामी है। कई codebases से migrations वाले साझा डेटाबेस संघर्षों का एक सामान्य स्रोत हैं।

## ज्ञात उपयोग

- रूबी on Rails Active Record Migrations ने, timestamped files और एक `schema_migrations` table के साथ, वेब विकास में दृष्टिकोण को लोकप्रिय बनाया।
- फ़्लाइवे `V1__description.sql` जैसे नाम वाले versioned SQL migrations लागू करता है और लागू migrations के checksums मान्य करता है।
- लिक्विबेस लागू changesets को एक `DATABASECHANGELOG` table में ट्रैक करता है।
- जैंगो और एंटिटी फ़्रेमवर्क कोर मॉडल बदलावों से migrations उत्पन्न करते हैं और उन्हें क्रम में लागू करते हैं।
- नोड.जेएस उपकरण जैसे Knex, node-pg-migrate, और Prisma Migrate उसी मॉडल का अनुसरण करते हैं।

## संबंधित पैटर्न

- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): तोड़ने वाले बदलावों को अनुक्रमित करता है ताकि पुराना और नया कोड सह-अस्तित्व में रह सकें; हर चरण एक versioned migration है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): वह जगह जहाँ migrations स्वचालित रूप से चलते हैं, उनकी ज़रूरत वाले कोड से पहले या साथ।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): वही विचार, versioned और समीक्षित बदलाव, servers और networks पर लागू।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): वह अभ्यास जो मैनुअल डेटाबेस बदलावों को अस्थिर बनाता है।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): हर migration को पिछले कोड version के साथ संगत होने के लिए बाध्य करता है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): migrations उसी artifact के अंदर ship होते हैं जो हर परिवेश से गुज़रता है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): हर सर्विस को उसके migration इतिहास का एकमात्र स्वामित्व देता है।

## संदर्भ और आगे पढ़ने के लिए

- Scott W. Ambler और Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006।
- Pramod Sadalage और Martin Fowler, “Evolutionary Database Design”, martinfowler.com। <https://martinfowler.com/articles/evodb.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 12, “Managing Data”।
- Ruby on Rails Guides, “Active Record Migrations”। <https://guides.rubyonrails.org/active_record_migrations.html>
- Django दस्तावेज़ीकरण, “Migrations”। <https://docs.djangoproject.com/en/stable/topics/migrations/>
- Microsoft, “Migrations Overview”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/>
- Redgate, Flyway दस्तावेज़ीकरण, “Versioned migrations”।
- PostgreSQL दस्तावेज़ीकरण, “Advisory Locks”। <https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS>
- Wikipedia, “Schema migration”। <https://en.wikipedia.org/wiki/Schema_migration>
