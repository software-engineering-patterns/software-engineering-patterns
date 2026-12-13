---
title: डेटा वॉल्ट
slug: डेटा-वॉल्ट
category: data
kind: pattern
summary: एक warehouse मॉडलिंग विधि जो व्यावसायिक keys (hubs), संबंधों (links), और वर्णनात्मक इतिहास (satellites) को insert-only tables में अलग करती है, ताकि कई स्रोतों को फिर से मॉडलिंग किए बिना एकीकृत और audit किया जा सके।
aliases:
  - डेटा वॉल्ट
  - डेटा वॉल्ट मॉडलिंग
  - डेटा वॉल्ट 2.0
  - Data Vault
  - Data Vault modeling
  - Data Vault 2.0
tags:
  - data-warehousing
  - data-modeling
  - auditability
  - integration
related:
  - स्टार-स्कीमा
  - स्नोफ़्लेक-स्कीमा
  - स्लोली-चेंजिंग-डाइमेंशन
  - बाइटेम्पोरल-डेटा
  - एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म
  - चेंज-डेटा-कैप्चर
  - मेडेलियन-आर्किटेक्चर
  - डेटा-लेकहाउस
---
# डेटा वॉल्ट

## सारांश

Data Vault एक enterprise [data warehouse](https://en.wikipedia.org/wiki/Data_warehouse) की integration परत को मॉडल करने का एक तरीक़ा है। यह हर व्यावसायिक अवधारणा को तीन प्रकार की table में विभाजित करता है: hubs जो व्यावसायिक keys रखते हैं, links जो keys के बीच संबंध रखते हैं, और satellites जो अपने पूरे बदलाव इतिहास के साथ वर्णनात्मक गुण रखते हैं। तीनों insert-only हैं, इसलिए vault हर स्रोत से हर record का हर version रखता है, और एक नया स्रोत जोड़ने का मतलब मौजूदा tables बदलने के बजाय tables जोड़ना है।

## अन्य नाम

डेटा वॉल्ट मॉडलिंग (Data Vault modeling); संशोधित विधि के लिए डेटा वॉल्ट 2.0, जो hash keys, एक raw vault और business vault विभाजन, और निर्धारित loading और project प्रथाएँ जोड़ती है।

## उद्देश्य

कई बदलते स्रोत सिस्टमों से डेटा को एक इतिहासबद्ध, auditable भंडार में एकीकृत करें जो पहले से load किए को फिर से लिखे बिना नए स्रोतों और बदले व्यावसायिक नियमों को सोख सके, और जिससे query-अनुकूल marts किसी भी समय फिर से बनाए जा सकें।

## समस्या

एक बीमा कंपनी के policies एक mainframe सिस्टम में हैं, claims एक व्यावसायिक claims package में, ग्राहक एक अधिग्रहण से विरासत में मिले दो CRMs में, और भुगतान एक cloud billing सेवा में। analytics टीम ने इन स्रोतों से सीधे एक [स्टार स्कीमा](../स्टार-स्कीमा/) बनाया। हर बार जब एक स्रोत बदलता है (claims vendor एक coverage प्रकार जोड़ता है, दूसरा CRM migrate होता है, finance “सक्रिय policy” को फिर से परिभाषित करता है), तो dimension और fact tables को फिर से डिज़ाइन और फिर से load करना होता है। जब भी प्रयास बचाने के लिए एक type 1 अधिलेखन चुना गया, इतिहास ग़ायब होता है। जब एक auditor पूछता है “warehouse ने 3 मार्च को इस policy का premium क्या बताया, और किस सिस्टम ने ऐसा कहा?”, तो कोई उत्तर नहीं दे सकता।

अंतर्निहित मुद्दा यह है कि एक star schema तीन चीज़ों को मिलाता है जो अलग दरों पर बदलती हैं: व्यावसायिक entities की पहचान (एक policy number का अर्थ शायद ही बदलता है), उनके बीच संबंध (एक policy एक ग्राहक की है), और उन पर लागू वर्णनात्मक गुण और व्यावसायिक नियम (premium, status, जोखिम band)। उन्हें एक table में मिलाने का मतलब है कि उनमें से किसी में भी बदलाव सब कुछ छूता है।

## संदर्भ और प्रभावी कारक

- **कई स्रोत, अतिव्यापी entities।** वही ग्राहक अलग keys और परस्पर विरोधी गुणों के साथ कई सिस्टमों में दिखता है।
- **स्रोत और नियम लगातार बदलते हैं।** नए सिस्टम आते हैं, पुराने सेवानिवृत्त होते हैं, और व्यावसायिक metrics की परिभाषा खिसकती है।
- **Auditability।** विनियमित उद्योगों को दिखाना होगा कि क्या load हुआ, कब, और कहाँ से, और पिछली रिपोर्टों को पुनः उत्पन्न करने में सक्षम होना होगा।
- **Load समानांतरता।** बड़ी मात्राएँ और कई स्रोत ऐसे loads के लिए धकेलते हैं जो surrogate keys के लिए एक-दूसरे की प्रतीक्षा किए बिना स्वतंत्र रूप से चल सकें।
- **Query उपयोगिता।** विश्लेषकों को सरल, तेज़ संरचनाएँ चाहिए, जो एक अत्यधिक सामान्यीकृत integration मॉडल नहीं है।
- **टीम लागत।** अधिक tables और अधिक मॉडलिंग नियमों को प्रबंधनीय रहने के लिए tooling, स्वचालन, और प्रशिक्षण चाहिए।

## समाधान

integration परत को तीन table प्रकारों से मॉडल करें, हर एक का एक अकेला काम, और उनमें कभी पंक्तियाँ update या delete न करें।

- **Hub**: एक मूल अवधारणा (ग्राहक संख्या, policy संख्या, ऑर्डर संख्या) के लिए प्रति अद्वितीय व्यावसायिक key एक पंक्ति। columns: व्यावसायिक key, hub की key के रूप में उसका एक hash, एक load timestamp, और record स्रोत। hubs उत्तर देते हैं “कौन सी entities मौजूद हैं?”
- **Link**: hub keys के प्रति अद्वितीय संबंध एक पंक्ति (ग्राहक policy रखता है, policy के विरुद्ध claim)। columns: भाग लेने वाली व्यावसायिक keys से गणना की गई एक hash key, hub hash keys, load timestamp, और record स्रोत। links उत्तर देते हैं “कौन सी entities संबंधित हैं?” और हमेशा many-to-many हैं, इसलिए cardinality में एक बदलाव कभी फिर से मॉडलिंग के लिए बाध्य नहीं करता।
- **Satellite**: ठीक एक hub या link के लिए वर्णनात्मक गुण, इतिहास के साथ। columns: parent hash key, load timestamp (मिलकर primary key), गुणों पर एक “hash diff”, record स्रोत, और गुण। एक नई पंक्ति केवल तब डाली जाती है जब hash diff बदलता है। आमतौर पर प्रति स्रोत सिस्टम और बदलाव दर एक satellite, इसलिए नए स्रोत मौजूदा को बदलने के बजाय satellites जोड़ते हैं।

Data Vault 2.0 sequences से [surrogate keys](https://en.wikipedia.org/wiki/Surrogate_key) लेने के बजाय सामान्यीकृत व्यावसायिक keys को [hashing](https://en.wikipedia.org/wiki/Hash_function) करके keys की गणना करता है। क्योंकि कोई भी loader अपने आप एक key की गणना कर सकता है, अलग स्रोतों के लिए hubs, links, और satellites समानांतर में load हो सकते हैं।

vault आमतौर पर एक **raw vault** में विभाजित होता है, जो बिना व्यावसायिक नियम लागू किए स्रोत डेटा संग्रहीत करता है, और एक **business vault** में, जो व्युत्पन्न satellites, deduplicated ग्राहकों के लिए same-as links, और point-in-time और bridge tables जोड़ता है जो query करना सस्ता बनाती हैं। downstream, **information marts** (अक्सर star schemas या [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/)) vault पर views या tables के रूप में बनाए जाते हैं और जब भी रिपोर्टिंग आवश्यकताएँ बदलें, गिराए और फिर से बनाए जा सकते हैं।

## संरचना

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_POLICY ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER_CRM : "described by"
    HUB_POLICY ||--o{ SAT_POLICY_MAINFRAME : "described by"
    LNK_CUSTOMER_POLICY ||--o{ SAT_CUSTOMER_POLICY_ROLE : "described by"
    HUB_CUSTOMER {
        char customer_hk
        string customer_number
        timestamp load_ts
        string record_source
    }
    LNK_CUSTOMER_POLICY {
        char customer_policy_hk
        char customer_hk
        char policy_hk
        timestamp load_ts
        string record_source
    }
    SAT_POLICY_MAINFRAME {
        char policy_hk
        timestamp load_ts
        char hash_diff
        string status
        decimal annual_premium
    }
```

hubs हर व्यावसायिक अवधारणा के केंद्र में बैठते हैं और पहचान के अलावा कुछ नहीं रखते। links hubs को जोड़ते हैं और संबंध के अलावा कुछ नहीं रखते। satellites hubs या links से लटकते हैं और सब कुछ वर्णनात्मक ले जाते हैं, प्रति बदलाव एक इतिहासबद्ध पंक्ति। एक policy का वर्तमान premium पढ़ने का मतलब policy hub को उसके satellite से जोड़ना और नवीनतम load timestamp चुनना है; इसे “3 मार्च तक” पढ़ने का मतलब उस समय पर या उससे पहले की नवीनतम पंक्ति चुनना है।

## उदाहरण

यह TypeScript loader policy प्रशासन सिस्टम से staged पंक्तियाँ लेता है और उन्हें एक hub, एक link, और एक satellite में लिखता है। यह hash keys और hash diffs की गणना करता है, hubs और links केवल तब डालता है जब key नई हो, और एक satellite पंक्ति केवल तब डालता है जब गुण नवीनतम version के बाद से बदले हों। हर statement एक insert है: कुछ भी update नहीं होता।

```typescript
import { createHash } from "node:crypto";

interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface StagedPolicy {
  policyNumber: string;
  customerNumber: string;
  status: "quoted" | "active" | "lapsed" | "canceled";
  annualPremium: number;
  currency: string;
}

const RECORD_SOURCE = "policy-admin.mainframe";

// Normalize business keys before hashing so " p-001 " and "P-001" match.
const normalizeKey = (key: string): string => key.trim().toUpperCase();

function hashKey(...businessKeys: string[]): string {
  return createHash("sha256").update(businessKeys.map(normalizeKey).join("||")).digest("hex");
}

function hashDiff(attributes: Record<string, string | number>): string {
  const canonical = Object.keys(attributes)
    .sort()
    .map((k) => `${k}=${String(attributes[k]).trim()}`)
    .join("||");
  return createHash("sha256").update(canonical).digest("hex");
}

class PolicyVaultLoader {
  constructor(private readonly db: Sql) {}

  async load(batch: readonly StagedPolicy[], loadTs: Date): Promise<void> {
    for (const row of batch) {
      const policyHk = hashKey(row.policyNumber);
      const customerHk = hashKey(row.customerNumber);
      const linkHk = hashKey(row.customerNumber, row.policyNumber);

      await this.insertHub("hub_policy", "policy_hk", "policy_number", policyHk, row.policyNumber, loadTs);
      await this.insertHub("hub_customer", "customer_hk", "customer_number", customerHk, row.customerNumber, loadTs);

      await this.db.query(
        `INSERT INTO lnk_customer_policy (customer_policy_hk, customer_hk, policy_hk, load_ts, record_source)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (customer_policy_hk) DO NOTHING`,
        [linkHk, customerHk, policyHk, loadTs, RECORD_SOURCE],
      );

      await this.insertSatelliteIfChanged(policyHk, row, loadTs);
    }
  }

  private async insertHub(
    table: "hub_policy" | "hub_customer",
    hkColumn: string,
    bkColumn: string,
    hk: string,
    businessKey: string,
    loadTs: Date,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO ${table} (${hkColumn}, ${bkColumn}, load_ts, record_source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${hkColumn}) DO NOTHING`,
      [hk, normalizeKey(businessKey), loadTs, RECORD_SOURCE],
    );
  }

  private async insertSatelliteIfChanged(policyHk: string, row: StagedPolicy, loadTs: Date) {
    const diff = hashDiff({
      status: row.status,
      annual_premium: row.annualPremium.toFixed(2),
      currency: row.currency,
    });
    // Insert only if the latest version differs; the vault keeps every change.
    await this.db.query(
      `INSERT INTO sat_policy_mainframe
         (policy_hk, load_ts, hash_diff, record_source, status, annual_premium, currency)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM (
           SELECT hash_diff FROM sat_policy_mainframe
           WHERE policy_hk = $1
           ORDER BY load_ts DESC
           LIMIT 1
         ) latest
         WHERE latest.hash_diff = $3
       )`,
      [policyHk, loadTs, diff, RECORD_SOURCE, row.status, row.annualPremium, row.currency],
    );
  }
}

// Usage: an hourly job over the staging area.
async function loadPolicies(db: Sql, staged: readonly StagedPolicy[]) {
  const loader = new PolicyVaultLoader(db);
  await loader.load(staged, new Date());

  // An information mart is just a query over the vault, here "premium as of" a date.
  return db.query<{ policy_number: string; status: string; annual_premium: string }>(
    `SELECT h.policy_number, s.status, s.annual_premium
     FROM hub_policy h
     JOIN LATERAL (
       SELECT status, annual_premium FROM sat_policy_mainframe
       WHERE policy_hk = h.policy_hk AND load_ts <= $1
       ORDER BY load_ts DESC LIMIT 1
     ) s ON true`,
    [new Date("2026-03-03T23:59:59Z")],
  );
}
```

कोड के तीन गुण पैटर्न ले जाते हैं। keys hashing से आती हैं, इसलिए hub, link, और satellite inserts की sequences पर कोई क्रम निर्भरता नहीं और वे अलग समानांतर jobs के रूप में चल सकते थे। हर table में ठीक एक प्रकार की सामग्री है। और फिर से चलाना सुरक्षित है: उसी batch को दो बार load करना कुछ नया नहीं डालता, जो loader को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाता है।

## कब उपयोग करें

- आप अतिव्यापी entities और बार-बार स्रोत बदलावों वाले कई परिचालन स्रोतों को एक enterprise warehouse में एकीकृत करते हैं।
- नियमन या आंतरिक audit को स्रोत record और load समय तक lineage के साथ पूरा इतिहास चाहिए।
- व्यावसायिक नियम अस्थिर या विवादित हैं, और आप किसी के उसकी व्याख्या तय करने से पहले कच्चा इतिहास संग्रहीत करना चाहते हैं।
- कई टीमें समानांतर में अलग स्रोत load करती हैं और साझा surrogate key sequences पर एक-दूसरे को अवरुद्ध नहीं करना चाहिए।
- आप स्वचालन (metadata से code generation) में निवेश कर सकते हैं क्योंकि सैकड़ों hub, link, और satellite loaders हाथ से लिखना टिकाऊ नहीं है।

## कब उपयोग न करें

- आपके पास एक या दो स्थिर स्रोत और मुट्ठी भर रिपोर्टें हैं। स्रोतों से सीधे बना एक [स्टार स्कीमा](../स्टार-स्कीमा/) कहीं सस्ता है।
- टीम में कोई विधि नहीं जानता और कोई tooling नहीं। एक आधा-लागू vault, updates चुपके से आते हुए और मिश्रित grain के satellites के साथ, एक vault या एक सादे dimensional मॉडल दोनों से बदतर है।
- उपयोगकर्ताओं को integration परत को सीधे query करना है। vault queries को कई joins और point-in-time तर्क चाहिए; पहले marts बनाएँ।
- आपका platform पहले से आपको सस्ता अपरिवर्तनीय इतिहास देता है (उदाहरण के लिए एक [डेटा लेकहाउस](../डेटा-लेकहाउस/) में table snapshots) और आपके auditors कच्ची स्रोत प्रतियों साथ में [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) logs से संतुष्ट हैं।
- latency लक्ष्य सेकंड हैं। vault loading और mart निर्माण आमतौर पर batch या micro-batch है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नए स्रोत मौजूदा को बदले बिना tables जोड़ते हैं | एक dimensional मॉडल से कहीं अधिक tables, और कहीं अधिक joins |
| insert-only इतिहास एक पूर्ण audit trail देता है | query-अनुकूल नहीं; ऊपर marts, point-in-time tables, या bridges चाहिए |
| hash keys समानांतर, स्वतंत्र loads की अनुमति देती हैं | hash टकराव, key सामान्यीकरण, और hash diff डिज़ाइन को सावधानी चाहिए |
| कच्चा इतिहास व्यावसायिक नियमों में बदलावों से बचता है, इसलिए marts फिर से बनाए जा सकते हैं | भंडारण हर बदलाव के साथ बढ़ता है; satellites को बदलाव दर द्वारा विभाजन चाहिए |
| अत्यधिक नियमित संरचना code generation के लिए उपयुक्त है | तीव्र सीखने का वक्र; लाभ अनुशासन और स्वचालन पर निर्भर करते हैं |

केंद्रीय तनाव अनुकूलनशीलता और प्रत्यक्षता के बीच है। Data Vault हर व्याख्या स्थगित करता है, हर version रखता है, और हर चिंता को अलग करता है, जो warehouse को बदलाव के प्रति लचीला और audit करने में आसान बनाता है। क़ीमत एक अतिरिक्त मॉडलिंग परत है जिसे कोई सीधे query नहीं करता और जिसे अपनी tooling चाहिए। इसे तब चुनें जब हर नए स्रोत या नियम बदलाव के लिए एक warehouse को फिर से बनाने की लागत स्पष्ट रूप से उस परत की लागत से अधिक हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उत्पन्न करें, हाथ से न लिखें।** hubs, links, और satellites सख़्त templates का अनुसरण करते हैं। loaders और DDL को metadata से चलाएँ ताकि एक नया स्रोत कॉन्फ़िगरेशन हो, कोड नहीं।
- **hashing से पहले keys सामान्यीकृत करें।** trim करें, upper-case करें, और समग्र भागों के बीच एक delimiter उपयोग करें। असंगत सामान्यीकरण सही दिखने वाले दोहरे hubs बनाता है।
- **satellites को स्रोत और बदलाव दर द्वारा विभाजित करें।** एक satellite जो एक दैनिक-बदलते शेष को एक शायद ही बदलते नाम के साथ मिलाता है हर शेष बदलाव पर नाम फिर से संग्रहीत करता है।
- **point-in-time (PIT) और bridge tables उपयोग करें।** वे हर hub key के लिए “समय T पर कौन सी satellite पंक्ति वर्तमान थी” पहले से गणना करती हैं, जो vault queries को वापस सरल equi-joins में बदलती है।
- **देर से या सुधारे डेटा को स्पष्ट रूप से संभालें।** load timestamps के साथ insert-only loading दर्ज करती है कि warehouse ने कुछ कब सीखा। अगर आपको यह भी चाहिए कि यह व्यवसाय में कब सत्य था, तो एक प्रभावी-समय column जोड़ें और [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) पढ़ें।
- **loaders को replay से टेस्ट करें।** उसी staging batch को दो बार load करें और शून्य नई पंक्तियों का दावा करें; एक बदला batch load करें और प्रति बदली key एक नई satellite पंक्ति का दावा करें।

## ज्ञात उपयोग

- डैन Linstedt ने 1990 के दशक में विधि विकसित की और 2000 से शुरू होने वाले लेखों की एक श्रृंखला में इसे प्रकाशित किया; Data Vault 2.0 2010 के दशक में आया।
- स्वचालन उपकरण जैसे dbt packages (उदाहरण के लिए AutomateDV), WhereScape, और VaultSpeed Data Vault संरचनाएँ और loaders उत्पन्न करते हैं।
- स्नोफ़्लेक और Databricks सहित data warehouse vendors अपने platforms पर Data Vault लागू करने पर मार्गदर्शन प्रकाशित करते हैं, अक्सर raw vault को एक [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/) में एक silver परत से map करते हुए।

## संबंधित पैटर्न

- [स्टार स्कीमा](../स्टार-स्कीमा/): एक vault के ऊपर बने information marts का सामान्य आकार; queries के लिए अनुकूलित, integration के लिए नहीं।
- [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/): रखरखाव के लिए dimensions सामान्यीकृत करता है, जबकि Data Vault integration और इतिहास के लिए पूरे मॉडल को सामान्यीकृत करता है।
- [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/): एक mart के अंदर dimension इतिहास; एक vault satellite प्रभावी रूप से हर चीज़ के लिए type 2 इतिहास है।
- [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/): vault के load-समय इतिहास में व्यावसायिक-प्रभावी समय जोड़ता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): उस staging क्षेत्र के लिए एक सामान्य feed जिससे vault load करता है।
- [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/): raw vault एक ELT प्रवाह में फिट होता है, व्यावसायिक नियम बाद में warehouse के अंदर लागू होते हुए।
- [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/) और [डेटा लेकहाउस](../डेटा-लेकहाउस/): platforms और परतें जहाँ एक vault अक्सर रखा जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Dan Linstedt और Michael Olschimke, *Building a Scalable Data Warehouse with Data Vault 2.0*, Morgan Kaufmann, 2015।
- Hans Hultgren, *Modeling the Agile Data Warehouse with Data Vault*, 2012।
- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit*, तीसरा संस्करण, Wiley, 2013। <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- W. H. Inmon, *Building the Data Warehouse*, चौथा संस्करण, Wiley, 2005। <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022। अध्याय 8 Inmon, Kimball, और Data Vault की तुलना करता है।
- Data Vault Alliance, Dan Linstedt द्वारा स्थापित प्रशिक्षण और समुदाय संगठन। <https://datavaultalliance.com/>
- Wikipedia, “Data vault modeling”। <https://en.wikipedia.org/wiki/Data_vault_modeling>
