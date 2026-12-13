---
title: एडजेसेंसी लिस्ट
slug: एडजेसेंसी-लिस्ट
category: data
kind: pattern
summary: एक relational table में एक वृक्ष संग्रहीत करें, हर पंक्ति को उसके parent की एक foreign key देकर, और उस पर चलने के लिए पुनरावर्ती queries उपयोग करें।
aliases:
  - एडजेसेंसी लिस्ट
  - आसन्नता सूची
  - पैरेंट संदर्भ
  - पैरेंट-चाइल्ड टेबल
  - स्व-संदर्भित तालिका
  - Adjacency List
  - Parent reference
  - Parent-child table
  - Self-referencing table
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - क्लोज़र-टेबल
  - नेस्टेड-सेट-मॉडल
  - मटीरियलाइज़्ड-पाथ
  - कंपोज़िट
  - मटीरियलाइज़्ड-व्यू
  - डीनॉर्मलाइज़ेशन
---
# एडजेसेंसी लिस्ट

## सारांश

एक adjacency list एक पदानुक्रम को एक table में संग्रहीत करती है जहाँ हर पंक्ति अपनी parent पंक्ति का एक संदर्भ रखती है। यह एक relational डेटाबेस में एक वृक्ष रखने का सबसे सरल और सबसे सामान्यीकृत तरीक़ा है: inserts और moves एक पंक्ति छूते हैं, और डेटाबेस एक foreign key से parent link लागू कर सकता है। एक पूरा उपवृक्ष या root तक का पथ पढ़ने को एक पुनरावर्ती query चाहिए, जिसका हर मुख्यधारा SQL डेटाबेस अब समर्थन करता है।

## अन्य नाम

पैरेंट संदर्भ (parent reference), पैरेंट-चाइल्ड टेबल (parent-child table), स्व-संदर्भित तालिका (self-referencing table)। Bill Karwin की *SQL Antipatterns* लापरवाह version को “Naive Trees” कहती है: self-joins की एक निश्चित संख्या के साथ query की गई एक adjacency list। नाम graph सिद्धांत से उधार लिया गया है, जहाँ एक [adjacency list](https://en.wikipedia.org/wiki/Adjacency_list) एक in-memory संरचना है जो हर शीर्ष के पड़ोसियों को सूचीबद्ध करती है; डेटाबेस पैटर्न इसके बजाय हर node के अकेले parent को सूचीबद्ध करता है।

## उद्देश्य

प्रति node एक पंक्ति और प्रति पंक्ति एक parent संदर्भ के साथ एक [tree](https://en.wikipedia.org/wiki/Tree_(data_structure)) दर्शाएँ, ताकि संरचना बदलने में आसान और पुराने व्युत्पन्न डेटा से दूषित करने में असंभव हो, और पूर्वजों और वंशजों के बारे में प्रश्नों का उत्तर देने के लिए पुनरावर्ती queries पर निर्भर रहें।

## समस्या

आप एक HR सिस्टम बना रहे हैं। हर कर्मचारी का एक manager है, मुख्य कार्यकारी को छोड़कर। people managers अपनी पूरी reporting line देखना चाहते हैं, केवल प्रत्यक्ष reports नहीं। payroll को हर उपाध्यक्ष के अधीन कुल वेतन लागत चाहिए। कर्मचारी profile पृष्ठ कर्मचारी से मुख्य कार्यकारी तक एक breadcrumb दिखाता है। पुनर्गठन हर तिमाही होते हैं: पूरी टीमें एक नए director के अधीन जाती हैं।

आप एक `manager_id` column जोड़कर काम समाप्त कह सकते हैं। फिर कोई “सभी reports” query को तीन self-joins के रूप में लिखता है क्योंकि org chart आज तीन स्तर गहरा है, और जिस दिन एक चौथा स्तर दिखता है वह चुपचाप लोगों को चूक जाती है। कोई और application कोड में उस पर चलने के लिए पूरी table memory में पढ़ता है, जो 200 कर्मचारियों के लिए काम करता है और 200,000 पर विफल होता है। इस बीच एक पुनर्गठन script एक director के manager को उसकी अपनी reports में से एक पर सेट करती है, एक चक्र बनाती हुई, और पुनरावर्ती रिपोर्ट निर्माता हमेशा के लिए loop करता है।

आपको एक वृक्ष प्रतिनिधित्व चाहिए जो बदलने में सरल हो, और मनमानी गहराई query करने का एक विश्वसनीय तरीक़ा।

## संदर्भ और प्रभावी कारक

- **writes सस्ते और सुरक्षित होने चाहिए।** पुनर्गठन, नई भर्तियों, और प्रस्थानों को table के बड़े हिस्सों को फिर से लिखने की ज़रूरत नहीं होनी चाहिए।
- **reads को मनमानी गहराई चाहिए।** उपवृक्ष और root तक के पथ किसी भी गहराई के हो सकते हैं, और गहराई समय के साथ बदलती है।
- **अखंडता मायने रखती है।** हर parent मौजूद होना चाहिए, एक root (या roots का एक ज्ञात समूह) होना चाहिए, और कोई चक्र नहीं होने चाहिए।
- **सामान्यीकरण।** व्युत्पन्न डेटा (पथ, पूर्वज सूचियाँ, अंतराल संख्याएँ) संग्रहीत करना reads तेज़ करता है लेकिन तालमेल से बाहर भटक सकता है।
- **डेटाबेस क्षमताएँ भिन्न होती हैं।** पुनरावर्ती common table expressions मानक SQL (SQL:1999) हैं और PostgreSQL, SQL Server, Oracle, SQLite, और MySQL 8 में उपलब्ध हैं, लेकिन पुराने सिस्टम और कुछ ORMs उन्हें भद्दा बनाते हैं।
- **वृक्ष आकार और रूप।** एक गहरा, बड़ा वृक्ष पुनरावर्ती queries को एक उथले, छोटे वाले से अधिक महँगा बनाता है।

## समाधान

table को एक nullable स्व-संदर्भित foreign key, `parent_id`, दें जो node के parent की ओर इंगित करती है। root nodes का parent null है। `parent_id` को index करें ताकि “X के बच्चे” एक index lookup हो।

प्रश्नों के उत्तर इस प्रकार दें:

- **एक node के बच्चे:** `WHERE parent_id = $1`।
- **एक node का parent:** पंक्ति पढ़ें।
- **पूरा उपवृक्ष:** एक [recursive common table expression](https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL) जो node पर शुरू होता है और बार-बार बच्चों को परिणाम पर जोड़ता है।
- **root तक का पथ:** दूसरी दिशा में वही पुनरावृत्ति, `parent_id` का ऊपर की ओर अनुसरण करते हुए।
- **एक उपवृक्ष हिलाएँ:** एक पंक्ति का `parent_id` अपडेट करें, यह जाँचने के बाद कि नया parent हिलाए जा रहे उपवृक्ष के अंदर नहीं है।
- **हटाएँ:** तय करें कि बच्चे node के साथ हटाए जाते हैं (`ON DELETE CASCADE`), दादा-parent से फिर से जोड़े जाते हैं, या delete अवरुद्ध करते हैं (`ON DELETE RESTRICT`)।

प्रतिभागी हैं अपने parent संदर्भ के साथ **node table**, **foreign key और बाधाएँ** जो इसे संगत रखती हैं, और **पुनरावर्ती queries** (या, कुछ डेटाबेस में, Oracle के `CONNECT BY` जैसा मालिकाना syntax) जो उस पर चलती हैं।

## संरचना

```mermaid
flowchart TB
    subgraph Table["employee table"]
        direction LR
        R1["id 1, Dana (CEO), parent null"]
        R2["id 2, Lee (VP Eng), parent 1"]
        R3["id 3, Sam (VP Sales), parent 1"]
        R4["id 4, Ari (Director), parent 2"]
        R5["id 5, Kim (Engineer), parent 4"]
    end
    T1((Dana)) --> T2((Lee))
    T1 --> T3((Sam))
    T2 --> T4((Ari))
    T4 --> T5((Kim))
```

हर पंक्ति केवल अपना parent संग्रहीत करती है। दाईं ओर का वृक्ष उन संदर्भों द्वारा निहित है। Lee के संगठन को सूचीबद्ध करने के लिए, एक पुनरावर्ती query Lee (id 2) पर शुरू होती है, वे पंक्तियाँ खोजती है जिनका parent 2 है (Ari), फिर वे पंक्तियाँ जिनका parent 4 है (Kim), और जब एक चरण कुछ नहीं पाता तो रुकती है। Kim का breadcrumb बनाने के लिए, query Kim पर शुरू होती है और Dana तक parent संदर्भों का अनुसरण करती है।

## उदाहरण

PostgreSQL में table:

```sql
CREATE TABLE employee (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  salary     integer NOT NULL,
  manager_id bigint REFERENCES employee(id) ON DELETE RESTRICT,
  CHECK (manager_id IS NULL OR manager_id <> id)
);
CREATE INDEX employee_manager_idx ON employee (manager_id);
```

एक छोटी TypeScript repository पुनरावर्ती queries को लपेटती है, moves को चक्रों के विरुद्ध बचाती है, और सपाट परिणाम को UI के लिए एक नेस्टेड संरचना में जोड़ती है।

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface EmployeeRow {
  id: number;
  name: string;
  title: string;
  salary: number;
  managerId: number | null;
  depth: number;
}

export interface OrgNode extends EmployeeRow {
  reports: OrgNode[];
}

export class CycleError extends Error {}

export class OrgChart {
  constructor(private readonly db: Db) {}

  async hire(name: string, title: string, salary: number, managerId: number | null): Promise<number> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO employee (name, title, salary, manager_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, title, salary, managerId],
    );
    return row.id;
  }

  /** The employee and everyone below them, at any depth. */
  async organization(rootId: number): Promise<EmployeeRow[]> {
    return this.db.query<EmployeeRow>(
      `WITH RECURSIVE org AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT e.id, e.name, e.title, e.salary, e.manager_id, org.depth + 1
           FROM employee e JOIN org ON e.manager_id = org.id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth
         FROM org ORDER BY depth, name`,
      [rootId],
    );
  }

  /** Breadcrumb from the top of the company down to this employee. */
  async reportingLine(employeeId: number): Promise<EmployeeRow[]> {
    const rows = await this.db.query<EmployeeRow>(
      `WITH RECURSIVE line AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT m.id, m.name, m.title, m.salary, m.manager_id, line.depth + 1
           FROM employee m JOIN line ON m.id = line.manager_id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth FROM line`,
      [employeeId],
    );
    return rows.reverse();
  }

  async salaryCost(rootId: number): Promise<number> {
    const org = await this.organization(rootId);
    return org.reduce((sum, e) => sum + e.salary, 0);
  }

  /** Move an employee, and implicitly their whole organization, under a new manager. */
  async reassign(employeeId: number, newManagerId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Serialize structural changes so two concurrent moves cannot create a cycle together.
      await tx.query("LOCK TABLE employee IN SHARE ROW EXCLUSIVE MODE");
      const [hit] = await tx.query<{ found: boolean }>(
        `WITH RECURSIVE up AS (
           SELECT id, manager_id FROM employee WHERE id = $1
           UNION ALL
           SELECT e.id, e.manager_id FROM employee e JOIN up ON e.id = up.manager_id
         )
         SELECT EXISTS (SELECT 1 FROM up WHERE id = $2) AS found`,
        [newManagerId, employeeId],
      );
      if (hit.found) throw new CycleError(`Employee ${newManagerId} reports to ${employeeId}`);
      await tx.query("UPDATE employee SET manager_id = $1 WHERE id = $2", [newManagerId, employeeId]);
    });
  }
}

export function toTree(rows: EmployeeRow[]): OrgNode | undefined {
  const nodes = new Map<number, OrgNode>(rows.map((r) => [r.id, { ...r, reports: [] }]));
  let root: OrgNode | undefined;
  for (const node of nodes.values()) {
    const parent = node.managerId === null ? undefined : nodes.get(node.managerId);
    if (parent && node.depth > 0) parent.reports.push(node);
    else root = node;
  }
  return root;
}
```

एक पुनर्गठन में इसका उपयोग:

```typescript
declare const db: Db;
const chart = new OrgChart(db);

const vpEngineering = 2;
const platformDirector = 4;
const dataDirector = 7;

const before = await chart.salaryCost(vpEngineering);
await chart.reassign(dataDirector, vpEngineering); // the data team now reports to engineering
const after = await chart.salaryCost(vpEngineering);
console.log(`Engineering cost changed by ${after - before}`);

const tree = toTree(await chart.organization(vpEngineering));
const crumbs = (await chart.reportingLine(platformDirector)).map((e) => e.name).join(" / ");
console.log(tree?.reports.length, crumbs);

await chart.reassign(vpEngineering, platformDirector).catch((e) => {
  if (e instanceof CycleError) console.warn("Rejected: would create a reporting cycle");
  else throw e;
});
```

डेटा टीम के move ने एक पंक्ति फिर से लिखी। एक [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/) के साथ यह table के एक बड़े हिस्से को फिर से क्रमांकित करता; एक [क्लोज़र टेबल](../क्लोज़र-टेबल/) के साथ यह प्रभावित पूर्वजों और वंशजों की हर जोड़ी के लिए एक पंक्ति हटाता और डालता। यह adjacency list की ताक़त है, और पुनरावर्ती queries वह हैं जिसकी यह क़ीमत लेती है।

## कब उपयोग करें

- पदानुक्रम अक्सर बदलता है: org charts, folder वृक्ष, टिप्पणी threads, project task विभाजन।
- आप सबसे सरल सही प्रतिनिधित्व चाहते हैं, एक साधारण foreign key द्वारा लागू, तालमेल में रखने के लिए कोई व्युत्पन्न डेटा नहीं।
- आपका डेटाबेस पुनरावर्ती common table expressions का समर्थन करता है, और वृक्ष मध्यम आकार के हैं या queries आमतौर पर एक उपवृक्ष तक सीमित हैं।
- अधिकांश queries प्रत्यक्ष बच्चों या parents के बारे में हैं, जैसे एक वृक्ष view को एक समय में एक स्तर आलस्य से विस्तारित करना।
- आप शुरू कर रहे हैं और अभी अपने read पैटर्न नहीं जानते। एक adjacency list बाद में दूसरे मॉडलों में migrate करना आसान है, क्योंकि वे सभी इससे निकाले जा सकते हैं।

## कब उपयोग न करें

- read-भारी कार्यभार जो विशाल वृक्षों पर लगातार बड़े उपवृक्ष माँगते हैं, जहाँ पुनरावर्ती queries एक bottleneck बनती हैं। एक [क्लोज़र टेबल](../क्लोज़र-टेबल/), [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/), या [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/) पर विचार करें।
- आपका डेटाबेस या ORM पुनरावर्ती queries नहीं चला सकता और आप application कोड से प्रति स्तर एक query जारी करते रह जाएँगे।
- एक node के कई parents हो सकते हैं, जैसे एक bill of materials जहाँ एक हिस्सा कई assemblies में दिखता है। वह एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) है, और इसे एक अकेले parent column के बजाय एक अलग edge table (एक [एसोसिएशन टेबल मैपिंग](../एसोसिएशन-टेबल-मैपिंग/)) चाहिए।
- आपको एक search index या एक key-value भंडार के अंदर वंशावली query करनी है जो पुनरावृत्ति नहीं कर सकता। इसके बजाय पथ को document में denormalize करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सबसे सरल schema: एक column और एक foreign key | उपवृक्ष और पूर्वज queries को पुनरावृत्ति चाहिए |
| moves और inserts एक अकेली पंक्ति बदलते हैं | गहरे या बड़े उपवृक्ष पुनरावर्ती queries को महँगा बनाते हैं |
| डेटाबेस द्वारा लागू referential अखंडता | चक्र एक foreign key द्वारा नहीं रोके जाते; application को जाँचना होगा |
| कोई व्युत्पन्न डेटा नहीं जो तालमेल से बाहर भटक सके | उपवृक्षों पर aggregates (गिनतियाँ, योग) हर अनुरोध पर पुनः गणना होते हैं |
| हर दूसरा वृक्ष मॉडल इससे निकाला जा सकता है | निश्चित self-joins वाले भोले कार्यान्वयन नई गहराइयों पर चुपचाप टूटते हैं |

केंद्रीय तनाव write सरलता और read लागत के बीच है। adjacency list न्यूनतम जानकारी संग्रहीत करती है, इसलिए हर बदलाव सस्ता है और कुछ भी तालमेल से बाहर नहीं जा सकता, लेकिन एक से अधिक स्तर के बारे में हर प्रश्न को query समय पर संरचना फिर से खोजनी पड़ती है। पुनरावर्ती queries के साथ, वह लागत आमतौर पर स्वीकार्य है: parent column पर एक index के साथ कुछ हज़ार पंक्तियों पर एक पुनरावर्ती query milliseconds में चलती है। जब यह स्वीकार्य होना बंद हो, तो adjacency list को सत्य के स्रोत के रूप में रखें और गर्म reads के लिए एक व्युत्पन्न संरचना (triggers द्वारा बनाए रखी एक closure table, एक cached पथ, या एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/)) जोड़ें, उसे बदलने के बजाय।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **parent column को index करें।** इसके बिना, हर पुनरावृत्ति चरण table को scan करता है।
- **चक्रों को स्पष्ट रूप से रोकें।** एक `CHECK` एक पंक्ति को अपना parent बनने से रोकता है, लेकिन लंबे चक्रों को उदाहरण में दिखाई पूर्वज जाँच चाहिए, locking (या serializable isolation) के साथ एक transaction में की गई ताकि समवर्ती moves एक loop में न मिल सकें।
- **पुनरावर्ती queries की रक्षा करें।** PostgreSQL 14 और बाद पुनरावर्ती queries पर एक `CYCLE` clause का समर्थन करते हैं; अन्यत्र, देखे पथ को एक array में ट्रैक करें या एक गहराई सीमा जोड़ें ताकि दूषित डेटा एक अनंत loop न करा सके।
- **भाई-बहनों को जान-बूझकर क्रमित करें।** अगर प्रदर्शन क्रम मायने रखता है, तो एक `position` column जोड़ें; अकेले parent संदर्भ का कोई क्रम नहीं।
- **विलोपन अर्थ तय करें।** cascading deletes दुर्घटनावश पूरा विभाग हटा सकते हैं। `RESTRICT` साथ में एक स्पष्ट “reports फिर से सौंपें” चरण आमतौर पर व्यावसायिक डेटा के लिए सुरक्षित है।
- **एक root या कई।** `CREATE UNIQUE INDEX one_root ON employee ((manager_id IS NULL)) WHERE manager_id IS NULL` जैसा एक unique expression index एक अकेला root लागू करता है, अगर वह domain का एक नियम है।
- **गहरे और चौड़े वृक्षों के साथ परखें,** एक हिलाए उपवृक्ष के साथ, और एक प्रयास किए चक्र के साथ।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल, SQL Server, Oracle, SQLite, और MySQL 8 सभी पुनरावर्ती common table expressions का समर्थन करते हैं, और उनका दस्तावेज़ीकरण मानक उदाहरण के रूप में parent-संदर्भ tables उपयोग करता है।
- ओरेकल Database ने दशकों से `CONNECT BY` के साथ parent-संदर्भ tables पर पदानुक्रमित queries का समर्थन किया है।
- डीजैंगो-ट्रीबियर्ड materialized path और nested sets के साथ एक adjacency list कार्यान्वयन देता है, ताकि एक library में लाभ-हानि की तुलना की जा सके।
- फ़ाइल सिस्टम parent संदर्भों के साथ directories मॉडल करते हैं, और Unix `..` प्रविष्टि शाब्दिक रूप से parent का एक pointer है।

## संबंधित पैटर्न

- [क्लोज़र टेबल](../क्लोज़र-टेबल/): हर पूर्वज और वंशज जोड़ी संग्रहीत करता है, तेज़ reads के लिए भंडारण और write लागत का सौदा करता हुआ; अक्सर एक adjacency list के साथ बनाए रखा जाता है।
- [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/): तेज़ उपवृक्ष reads और धीमे writes के लिए वृक्ष को नेस्टेड अंतरालों के रूप में encode करता है, विपरीत संतुलन।
- [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/): हर node का पूरा पथ एक string के रूप में संग्रहीत करता है, मध्यम write लागत के साथ तेज़ prefix queries देता हुआ।
- [कंपोज़िट](../कंपोज़िट/): object-उन्मुख समकक्ष; एक adjacency list एक composite संरचना को persist करने का एक सामान्य तरीक़ा है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): उपवृक्ष योग जैसे महँगे पुनरावर्ती aggregates cache कर सकता है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): adjacency list के हर तेज़-पढ़ने वाले विकल्प के पीछे की सामान्य चाल।

## संदर्भ और आगे पढ़ने के लिए

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, दूसरा संस्करण, Morgan Kaufmann, 2012। <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, अध्याय “Naive Trees”। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- PostgreSQL दस्तावेज़ीकरण, “WITH Queries (Common Table Expressions)”। <https://www.postgresql.org/docs/current/queries-with.html>
- Microsoft, “Hierarchical data (SQL Server)”, SQL Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- Wikipedia, “Hierarchical and recursive queries in SQL”। <https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL>
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006।
- django-treebeard दस्तावेज़ीकरण। <https://django-treebeard.readthedocs.io/>
