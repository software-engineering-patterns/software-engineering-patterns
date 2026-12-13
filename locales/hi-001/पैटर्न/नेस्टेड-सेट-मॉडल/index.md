---
title: नेस्टेड सेट मॉडल
slug: नेस्टेड-सेट-मॉडल
category: data
kind: pattern
summary: एक वृक्ष के nodes को एक depth-first चाल में क्रमांकित करें ताकि हर node एक बाएँ और दाएँ मान रखे जो उसके सभी वंशजों को घेरते हैं, उपवृक्ष reads को एक अकेली range query बनाते हुए।
aliases:
  - नेस्टेड सेट मॉडल
  - नीड़ित समुच्चय मॉडल
  - नेस्टेड सेट्स
  - संशोधित प्रीऑर्डर ट्री ट्रैवर्सल
  - सेल्को वृक्ष
  - Nested Set Model
  - Nested sets
  - Modified preorder tree traversal
  - MPTT
  - Celko trees
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - एडजेसेंसी-लिस्ट
  - क्लोज़र-टेबल
  - मटीरियलाइज़्ड-पाथ
  - कंपोज़िट
  - मटीरियलाइज़्ड-व्यू
  - डीनॉर्मलाइज़ेशन
---
# नेस्टेड सेट मॉडल

## सारांश

nested set मॉडल एक वृक्ष को depth-first चलकर और हर node को दो संख्याएँ देकर संग्रहीत करता है: `lft`, जब चाल node में प्रवेश करती है तब सौंपी, और `rgt`, जब वह उसे छोड़ती है तब सौंपी। एक node के वंशज ठीक वे nodes हैं जिनकी संख्याएँ उसकी अपनी के बीच आती हैं, इसलिए “X के नीचे सब कुछ” एक range query है, पहले से प्रदर्शन क्रम में। Joe Celko ने SQL के लिए मॉडल लोकप्रिय बनाया। यह सुंदर ढंग से पढ़ता है और बुरी तरह लिखता है: एक node डालना या हिलाना, औसतन, आधी table को फिर से क्रमांकित करता है।

## अन्य नाम

नेस्टेड सेट्स (nested sets), संशोधित प्रीऑर्डर ट्री ट्रैवर्सल (modified preorder tree traversal, MPTT), सेल्को वृक्ष (Celko trees)। क्रमांकन एक [preorder tree traversal](https://en.wikipedia.org/wiki/Tree_traversal) है जो प्रवेश और निकास दोनों दर्ज करता है।

## उद्देश्य

एक [tree](https://en.wikipedia.org/wiki/Tree_(data_structure)) की संरचना को नेस्टेड संख्यात्मक अंतरालों के रूप में encode करें, ताकि उपवृक्ष सदस्यता, पूर्वज श्रृंखलाएँ, वंशज गिनतियाँ, और क्रमित traversal सभी सरल तुलनाओं से उत्तर दिए जा सकें जिनकी एक B-tree index अच्छी सेवा करता है, पुनरावृत्ति के बिना।

## समस्या

आप लगभग 8,000 श्रेणियों की एक उत्पाद वर्गीकरण के साथ एक ऑनलाइन स्टोर चलाते हैं: Home, फिर Kitchen, फिर Cookware, फिर Frying Pans, फिर Cast Iron, इत्यादि, आठ स्तर गहराई तक। हर पृष्ठ एक navigation menu दिखाता है, हर श्रेणी पृष्ठ श्रेणी और उसकी सभी उपश्रेणियों से उत्पाद सूचीबद्ध करता है, और हर उत्पाद पृष्ठ एक breadcrumb दिखाता है। ये अनुरोध प्रति दिन लाखों बार चलते हैं।

दूसरी ओर, वर्गीकरण को एक merchandising टीम सप्ताह में कुछ बार संपादित करती है, अक्सर एक back-office उपकरण में जो बदलावों को एक batch में प्रकाशित करता है।

एक [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) के साथ, “Kitchen और नीचे के सभी उत्पाद” को हर पृष्ठ view पर एक पुनरावर्ती query चाहिए। caching मदद करता है लेकिन अमान्यकरण उलझा है, और उत्पाद search सेवा, जो डेटाबेस को सीधे query करती है, के पास पुनरावृत्ति व्यक्त करने का कोई अच्छा तरीक़ा नहीं। आप चाहते हैं कि उपवृक्ष सदस्यता एक `BETWEEN` जितनी सस्ती हो, और जब वर्गीकरण बदले तो आप अधिक भुगतान करने को तैयार हैं।

## संदर्भ और प्रभावी कारक

- **reads writes से कहीं अधिक हैं,** और reads आमतौर पर पूरे उपवृक्ष या पूरे पथ चाहते हैं।
- **क्रमित output मायने रखता है।** menus और sitemaps को वृक्ष प्रदर्शन क्रम में, depth first, चाहिए।
- **पुनरावृत्ति अनुपलब्ध या महँगी है** कुछ कोड पथों में (रिपोर्टिंग उपकरण, search filters, पुराने डेटाबेस)।
- **writes दुर्लभ हैं और batch किए जा सकते हैं,** या एक back-office उपकरण में होते हैं जहाँ एक छोटा lock स्वीकार्य है।
- **अखंडता मायने रखती है,** लेकिन अंतराल संख्याओं को foreign keys से नहीं बचाया जा सकता, केवल सावधान कोड और जाँचों से।
- **समवर्तिता।** हर संरचनात्मक write कई पंक्तियाँ छूता है, इसलिए समवर्ती संपादनों को क्रमबद्ध करना होगा।

## समाधान

वृक्ष पर depth-first चलें, बच्चों को प्रदर्शन क्रम में देखते हुए, 1 से शुरू होने वाले एक counter के साथ। जब आप एक node में प्रवेश करते हैं, तो counter को `lft` को सौंपें और उसे बढ़ाएँ। जब आप उसे छोड़ते हैं, उसके सभी वंशजों के बाद, तो counter को `rgt` को सौंपें और उसे बढ़ाएँ। हर node का अंतराल `[lft, rgt]` तब उसके सभी वंशजों के अंतराल रखता है और किसी और के नहीं।

वह अकेला अपरिवर्तनीय अधिकांश प्रश्नों का उत्तर देता है:

- **X का उपवृक्ष:** `WHERE lft BETWEEN X.lft AND X.rgt`, प्रदर्शन क्रम के लिए `lft` द्वारा क्रमित।
- **X के पूर्वज (breadcrumb):** `WHERE lft < X.lft AND rgt > X.rgt`, `lft` द्वारा क्रमित।
- **वंशजों की संख्या:** `(rgt - lft - 1) / 2`, बिना किसी query के।
- **क्या X एक leaf है?** `rgt = lft + 1`।
- **क्या A, B का एक पूर्वज है?** `A.lft < B.lft AND B.rgt < A.rgt`।

writes लागत हैं। P के अंतिम बच्चे के रूप में एक node डालना insertion बिंदु के दाईं ओर हर `lft` और `rgt` में 2 जोड़कर जगह बनाता है, फिर अंतराल उपयोग करता है। एक उपवृक्ष हटाना अंतराल बंद करता है। एक उपवृक्ष हिलाना एक अंतराल का delete और insert है, कई पंक्तियों पर अंकगणित के साथ किया गया। कई कार्यान्वयन एक `depth` column और एक `parent_id` भी जोड़ते हैं, ताकि “प्रत्यक्ष बच्चे” आसान हो और अगर संख्याएँ कभी दूषित हों तो वृक्ष parent संदर्भों से फिर से बनाया जा सके।

## संरचना

```mermaid
flowchart TB
    H["Home<br/>1, 12"] --> K["Kitchen<br/>2, 9"]
    H --> G["Garden<br/>10, 11"]
    K --> C["Cookware<br/>3, 6"]
    K --> T["Tableware<br/>7, 8"]
    C --> F["Frying Pans<br/>4, 5"]
```

चाल Home (1), Kitchen (2), Cookware (3), Frying Pans (4) में प्रवेश करती है, Frying Pans (5) छोड़ती है, Cookware (6) छोड़ती है, Tableware (7, 8) में प्रवेश करती और छोड़ती है, Kitchen (9) छोड़ती है, Garden (10, 11) में प्रवेश करती और छोड़ती है, और Home (12) छोड़ती है। Kitchen का अंतराल, 2 से 9, Cookware, Frying Pans, और Tableware रखता है और कुछ और नहीं। Frying Pans के पूर्वज वे nodes हैं जिनका अंतराल 4 से 5 को घेरता है: Home, Kitchen, और Cookware। Kitchen के (9 - 2 - 1) / 2 = 3 वंशज हैं।

## उदाहरण

PostgreSQL में table:

```sql
CREATE TABLE category (
  id        bigserial PRIMARY KEY,
  parent_id bigint REFERENCES category(id),
  name      text NOT NULL,
  slug      text NOT NULL UNIQUE,
  lft       integer NOT NULL,
  rgt       integer NOT NULL,
  depth     integer NOT NULL,
  CHECK (lft < rgt)
);
CREATE INDEX category_lft_rgt_idx ON category (lft, rgt);
```

नीचे का TypeScript गर्म read पथों, एक insert, एक उपवृक्ष delete, और parent संदर्भों से एक पूर्ण पुनर्निर्माण को कवर करता है, जिसे back-office प्रकाशन bulk संपादनों के बाद उपयोग करता है।

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  lft: number;
  rgt: number;
  depth: number;
}

const COLUMNS = `id, parent_id AS "parentId", name, slug, lft, rgt, depth`;

export class Taxonomy {
  constructor(private readonly db: Db) {}

  private async bySlug(db: Db, slug: string): Promise<Category> {
    const [row] = await db.query<Category>(`SELECT ${COLUMNS} FROM category WHERE slug = $1`, [slug]);
    if (!row) throw new Error(`Unknown category ${slug}`);
    return row;
  }

  /** The category and everything under it, in menu order. */
  async subtree(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "c." + c).join(", ")}
         FROM category c JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1
        ORDER BY c.lft`,
      [slug],
    );
  }

  async breadcrumb(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "a." + c).join(", ")}
         FROM category a JOIN category node ON a.lft <= node.lft AND a.rgt >= node.rgt
        WHERE node.slug = $1
        ORDER BY a.lft`,
      [slug],
    );
  }

  /** Products in the category or any subcategory: one range join, no recursion. */
  async productIds(slug: string): Promise<number[]> {
    const rows = await this.db.query<{ id: number }>(
      `SELECT p.id
         FROM product p
         JOIN category c ON c.id = p.category_id
         JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1`,
      [slug],
    );
    return rows.map((r) => r.id);
  }

  /** Add a category as the last child of a parent. Shifts every node to the right. */
  async addChild(parentSlug: string, name: string, slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const parent = await this.bySlug(tx, parentSlug);
      await tx.query("UPDATE category SET rgt = rgt + 2 WHERE rgt >= $1", [parent.rgt]);
      await tx.query("UPDATE category SET lft = lft + 2 WHERE lft > $1", [parent.rgt]);
      await tx.query(
        "INSERT INTO category (parent_id, name, slug, lft, rgt, depth) VALUES ($1, $2, $3, $4, $5, $6)",
        [parent.id, name, slug, parent.rgt, parent.rgt + 1, parent.depth + 1],
      );
    });
  }

  async removeSubtree(slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const node = await this.bySlug(tx, slug);
      const width = node.rgt - node.lft + 1;
      await tx.query("DELETE FROM category WHERE lft BETWEEN $1 AND $2", [node.lft, node.rgt]);
      await tx.query("UPDATE category SET rgt = rgt - $1 WHERE rgt > $2", [width, node.rgt]);
      await tx.query("UPDATE category SET lft = lft - $1 WHERE lft > $2", [width, node.rgt]);
    });
  }

  /** Renumber the whole tree from parent references, for example after a batch of edits. */
  async rebuild(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const rows = await tx.query<{ id: number; parentId: number | null; name: string }>(
        `SELECT id, parent_id AS "parentId", name FROM category`,
      );
      for (const n of numberTree(rows)) {
        await tx.query("UPDATE category SET lft = $1, rgt = $2, depth = $3 WHERE id = $4", [
          n.lft,
          n.rgt,
          n.depth,
          n.id,
        ]);
      }
    });
  }
}

/** Depth-first numbering; children are visited in name order. */
export function numberTree(
  rows: { id: number; parentId: number | null; name: string }[],
): { id: number; lft: number; rgt: number; depth: number }[] {
  const children = new Map<number | null, typeof rows>();
  for (const r of rows) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  const out: { id: number; lft: number; rgt: number; depth: number }[] = [];
  let counter = 1;
  const visit = (id: number, depth: number): void => {
    const entry = { id, lft: counter++, rgt: 0, depth };
    out.push(entry);
    for (const child of children.get(id) ?? []) visit(child.id, depth + 1);
    entry.rgt = counter++;
  };
  for (const root of children.get(null) ?? []) visit(root.id, 0);
  if (out.length !== rows.length) throw new Error("Tree has orphans or a cycle");
  return out;
}
```

storefront reads उपयोग करता है; back office writes उपयोग करता है:

```typescript
declare const db: Db;
const taxonomy = new Taxonomy(db);

// Storefront: one range query each, no recursion.
const menu = await taxonomy.subtree("kitchen");
const crumbs = (await taxonomy.breadcrumb("cast-iron-pans")).map((c) => c.name).join(" > ");
const products = await taxonomy.productIds("cookware");
const leafCount = menu.filter((c) => c.rgt === c.lft + 1).length;
console.log(crumbs, products.length, `${leafCount} leaf categories under Kitchen`);

// Back office: structural edits lock the table and shift numbers.
await taxonomy.addChild("cookware", "Carbon Steel Pans", "carbon-steel-pans");
await taxonomy.removeSubtree("seasonal-clearance");
await taxonomy.rebuild(); // after a bulk import edited parent_id directly
```

`addChild` को देखें: एक श्रेणी जोड़ने के लिए यह हर उस node को अपडेट करता है जिसकी संख्याएँ insertion बिंदु के दाईं ओर बैठती हैं, जो वृक्ष की शुरुआत के पास एक node के लिए लगभग पूरी table है। यह सप्ताह में कुछ बार संपादित एक वर्गीकरण के लिए ठीक है। यह हर सेकंड एक उत्तर पाने वाले एक टिप्पणी thread के लिए विनाशकारी होगा, यही कारण है कि टिप्पणी सिस्टम इसके बजाय एक [क्लोज़र टेबल](../क्लोज़र-टेबल/) या एक adjacency list उपयोग करते हैं।

## कब उपयोग करें

- वृक्ष बदलने की तुलना में कहीं अधिक पढ़ा जाता है: उत्पाद वर्गीकरण, navigation menus, भौगोलिक पदानुक्रम, दस्तावेज़ रूपरेखाएँ, प्रकाशित वर्गीकरण योजनाएँ।
- आपको depth-first प्रदर्शन क्रम में पूरे उपवृक्ष, या वंशज गिनतियाँ, बहुत सस्ते में चाहिए।
- पुनरावर्ती queries अनुपलब्ध, धीमी, या डेटा पढ़ने वाले उपकरणों में व्यक्त करने में कठिन हैं।
- संरचनात्मक बदलाव क्रमबद्ध या batch किए जा सकते हैं, उदाहरण के लिए एक back-office उपकरण से प्रकाशित।
- आपको तेज़ “क्या A, B का पूर्वज है” जाँचें चाहिए, उदाहरण के लिए एक read-अधिकतर पदानुक्रम में विरासत में मिली अनुमतियों के लिए।

## कब उपयोग न करें

- वृक्ष अक्सर या समवर्ती रूप से बदलता है: टिप्पणी threads, chat उत्तर, लाइव folder वृक्ष। हर insert table के बड़े हिस्सों को lock करता और फिर से लिखता है।
- आपको स्वयं संरचना पर referential अखंडता चाहिए। अंतरालों को foreign keys से नहीं बचाया जा सकता, और एक अकेला ख़राब update पूरे वृक्ष को चुपचाप दूषित करता है।
- आपको अक्सर प्रत्यक्ष बच्चे चाहिए और आप `parent_id` या `depth` संग्रहीत नहीं करते: केवल अंतरालों से तत्काल बच्चे खोजना भद्दा है।
- एक node के कई parents हो सकते हैं। नेस्टेड अंतराल केवल वृक्षों का वर्णन करते हैं।
- पुनरावर्ती queries के साथ एक [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) पहले से पर्याप्त तेज़ है। आधुनिक डेटाबेस ने इसे अधिकांश applications के लिए सरल डिफ़ॉल्ट बना दिया है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपवृक्ष, पूर्वज, और गिनती queries को पुनरावृत्ति की ज़रूरत नहीं | inserts, deletes, और moves औसतन आधी पंक्तियाँ अपडेट करते हैं |
| `lft` पर क्रमबद्ध करके परिणाम depth-first क्रम में निकलते हैं | संरचनात्मक writes को एक table-स्तरीय lock या क्रमिक निष्पादन चाहिए |
| वंशज गिनती और leaf जाँच को query की ज़रूरत नहीं | कोई foreign key अंतरालों की रक्षा नहीं करती; दूषण मौन है |
| किसी भी SQL डेटाबेस पर काम करता है, पुराने सहित | अतिरिक्त columns के बिना प्रत्यक्ष-बच्चे queries भद्दी हैं |
| अनुमति जाँचों के लिए तेज़ पूर्वज परीक्षण | नए लोगों के लिए पढ़ने, debug करने, और हाथ से संशोधित करने में कठिन |

केंद्रीय तनाव read लागत और write लागत के बीच है, एक चरम तक धकेला गया। nested set मॉडल पूरे वृक्ष के आकार को संख्याओं में encode करके लगभग हर read को एक range तुलना बनाता है, और वही encoding का मतलब है कि आकार में कोई भी बदलाव पूरे वृक्ष में संख्याएँ हिलाता है। यह उन पदानुक्रमों के लिए एक उत्कृष्ट फिट है जो प्रभावी रूप से प्रकाशित दस्तावेज़ हैं और किसी भी ऐसी चीज़ के लिए ख़राब फिट जिसे उपयोगकर्ता लाइव संपादित करते हैं। इसे चुनने से पहले, जाँचें कि क्या एक [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/) या [क्लोज़र टेबल](../क्लोज़र-टेबल/) आपको कहीं सस्ते writes के साथ पर्याप्त तेज़ reads देता है; वे अक्सर देते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **`parent_id` भी रखें।** यह प्रत्यक्ष-बच्चे queries को तुच्छ बनाता है, और कुछ ग़लत होने पर यह आपको क्रमांकन फिर से बनाने देता है (जैसा `rebuild` करता है)।
- **संरचनात्मक बदलावों के लिए lock करें।** समवर्ती inserts जो हर एक संख्याएँ खिसकाते हैं वृक्ष को दूषित करेंगे। एक table lock, एक advisory lock, या एक अकेली लेखक प्रक्रिया सभी काम करते हैं।
- **नियमित रूप से मान्य करें।** जाँचें कि `lft < rgt`, कि 1 से node गिनती के दोगुने तक हर संख्या ठीक एक बार दिखती है, और कि हर node का अंतराल उसके parent के अंदर है। इसे tests में और एक निर्धारित job के रूप में चलाएँ।
- **फिर से क्रमांकन घटाने के लिए अंतराल छोड़ें या परिमेय संख्याएँ उपयोग करें।** अंतराल वाला क्रमांकन (10, 20, 30) या भिन्नों के साथ नेस्टेड अंतराल, जैसा Vadim Tropashko द्वारा वर्णित, कई inserts को सस्ता बनाते हैं, अधिक जटिल अंकगणित की क़ीमत पर।
- **वृद्धिशील संपादनों पर batch पुनर्निर्माण** जब संपादन एक back-office उपकरण से आते हैं। 8,000 पंक्तियों को एक बार फिर से क्रमांकित करना संख्याओं को दर्जनों बार खिसकाने से सस्ता और सुरक्षित है।
- **भाई-बहन क्रम चाल क्रम है।** तय करें कि इसे क्या निर्धारित करता है (नाम, स्पष्ट स्थिति) और inserts और पुनर्निर्माणों में इसे संगत रूप से उपयोग करें।
- **एक table में कई वृक्षों** को हर query और index में एक `tree_id` column चाहिए, जैसा django-mptt करता है।

## ज्ञात उपयोग

- डीजैंगो-एमपीटीटी Django मॉडलों के लिए modified preorder tree traversal लागू करता है और श्रेणी वृक्षों और menus के लिए व्यापक रूप से उपयोग होता है।
- डीजैंगो-ट्रीबियर्ड adjacency list और materialized path के बगल में एक nested sets कार्यान्वयन देता है, जो इसे तीनों की तुलना के लिए उपयोगी बनाता है।
- ऑसम_नेस्टेड_सेट (awesome_nested_set) Ruby on Rails मॉडलों के लिए nested sets देता है।
- पीएचपी के लिए Doctrine Extensions वृक्ष entities के लिए एक nested set रणनीति का समर्थन करता है।
- जो Celko की पुस्तकें nested sets को SQL में पदानुक्रमों के लिए मूल तकनीक के रूप में प्रस्तुत करती हैं, और कई content management सिस्टमों ने उन्हें पृष्ठ वृक्षों के लिए अपनाया।

## संबंधित पैटर्न

- [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/): विपरीत संतुलन, सस्ते writes और पुनरावर्ती reads के साथ; आमतौर पर सत्य के स्रोत के रूप में nested sets के साथ रखा जाता है।
- [क्लोज़र टेबल](../क्लोज़र-टेबल/): nested sets जैसे गैर-पुनरावर्ती reads, सस्ते inserts और foreign keys के साथ, एक अतिरिक्त table की क़ीमत पर।
- [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/): पूर्वज श्रृंखला को एक string के रूप में संग्रहीत करता है; उपवृक्ष queries prefix मिलान बनती हैं, और inserts एक पंक्ति छूते हैं।
- [कंपोज़िट](../कंपोज़िट/): वह object मॉडल जिसमें ये वृक्ष आमतौर पर load किए जाते हैं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): जब writes दुर्लभ हों तो महँगे पदानुक्रम reads पहले से गणना करने का एक और तरीक़ा।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): nested sets वृक्ष के आकार का संख्याओं में एक चरम denormalization हैं।

## संदर्भ और आगे पढ़ने के लिए

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, दूसरा संस्करण, Morgan Kaufmann, 2012। <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Joe Celko, *Joe Celko's SQL for Smarties: Advanced SQL Programming*, पाँचवाँ संस्करण, Morgan Kaufmann, 2014, पदानुक्रमों पर अध्याय।
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, अध्याय “Naive Trees”, जो nested sets की विकल्पों से तुलना करता है। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Vadim Tropashko, “Nested Intervals Tree Encoding in SQL”, *ACM SIGMOD Record* 34(2), 2005। <https://doi.org/10.1145/1083784.1083793>
- Wikipedia, “Nested set model”। <https://en.wikipedia.org/wiki/Nested_set_model>
- Mike Hillyer, “Managing Hierarchical Data in MySQL”, adjacency lists और nested sets की तुलना करने वाला एक व्यापक रूप से उद्धृत tutorial।
- django-mptt दस्तावेज़ीकरण। <https://django-mptt.readthedocs.io/>
- awesome_nested_set, Ruby gem स्रोत और दस्तावेज़ीकरण। <https://github.com/collectiveidea/awesome_nested_set>
