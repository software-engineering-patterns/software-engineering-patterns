---
title: मटीरियलाइज़्ड पाथ
slug: मटीरियलाइज़्ड-पाथ
category: data
kind: pattern
summary: हर वृक्ष node की पूर्वजों की पूरी श्रृंखला को एक string column के रूप में संग्रहीत करें, ताकि उपवृक्ष और पूर्वज queries सरल prefix मिलान बनें।
aliases:
  - मटेरियलाइज़्ड पाथ
  - भौतिकीकृत पथ
  - पथ गणना
  - वंशावली कॉलम
  - Materialized Path
  - Path Enumeration
  - Lineage Column
tags:
  - hierarchical-data
  - sql
  - trees
  - schema-design
related:
  - एडजेसेंसी-लिस्ट
  - क्लोज़र-टेबल
  - नेस्टेड-सेट-मॉडल
  - डीनॉर्मलाइज़ेशन
  - इंडेक्स-टेबल
  - मटीरियलाइज़्ड-व्यू
---
# मटीरियलाइज़्ड पाथ

## सारांश

एक materialized path, एक वृक्ष की हर पंक्ति पर, root से उस पंक्ति तक keys का अनुक्रम संग्रहीत करता है, उदाहरण के लिए `/1/4/9/`। एक node के हर वंशज को खोजना उस column पर एक prefix मिलान बनता है, और हर पूर्वज खोजना string को विभाजित करने की बात है। यह एक relational table में एक वृक्ष रखने के चार क्लासिक तरीक़ों में से एक है, और वह जो सबसे अधिक बार सरलता और query शक्ति के बीच आदर्श बिंदु पर पहुँचता है।

## अन्य नाम

पथ गणना (path enumeration, वह नाम जो Bill Karwin *SQL Antipatterns* में उपयोग करते हैं), वंशावली कॉलम (lineage column), पथ कॉलम (path column)। PostgreSQL का `ltree` extension उसी विचार का एक अंतर्निहित कार्यान्वयन है।

## उद्देश्य

सामान्य पदानुक्रमित queries (पूरा उपवृक्ष, सभी पूर्वज, गहराई, breadcrumb) को एक indexed query से, पुनरावृत्ति के बिना, उत्तर देने योग्य बनाएँ, हर node की वृक्ष में स्थिति को सीधे node पर दर्ज करके।

## समस्या

आप एक ऑनलाइन स्टोर के लिए उत्पाद catalog चलाते हैं। श्रेणियाँ नेस्ट होती हैं: Electronics में Audio है, जिसमें Headphones है, जिसमें Wireless और Wired हैं। marketing जब चाहे नए स्तर जोड़ता है, इसलिए गहराई निश्चित नहीं।

पहला schema स्पष्ट वाला है: एक `parent_id` column वाली एक `categories` table, [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/)। इसमें डालना आसान और समझना आसान है। फिर उत्पाद listing पृष्ठ को “Audio में सभी उत्पाद, किसी भी गहराई पर हर उपश्रेणी सहित” चाहिए। हर उत्पाद पृष्ठ के शीर्ष पर breadcrumb को “Electronics > Audio > Headphones > Wireless” चाहिए। search facets को “हर शीर्ष-स्तरीय श्रेणी के अधीन कितने उत्पाद” चाहिए।

केवल `parent_id` के साथ, इनमें से हर एक को या तो application कोड में एक loop (प्रति स्तर एक query, क्लासिक “N+1 queries” आकार) या एक पुनरावर्ती common table expression चाहिए। पुनरावर्ती CTEs काम करते हैं, लेकिन उन्हें अच्छी तरह index करना कठिन है, पढ़ना कठिन है, वे डेटाबेस में अलग व्यवहार करते हैं, और वे ऐसे डेटा के लिए हर पृष्ठ view पर चलते हैं जो शायद सप्ताह में दो बार बदलता है। Audio उत्पाद सूचीबद्ध करने वाले पृष्ठ की लागत अब एक सपाट listing से दस गुना है, और लागत वृक्ष की गहराई के साथ बढ़ती है।

आप जो चाहते हैं वह “Audio के अधीन सब कुछ” को उतने सस्ते में पूछने का एक तरीक़ा है जितना आप “श्रेणी 4 वाली हर चीज़” पूछते हैं।

## संदर्भ और प्रभावी कारक

- **reads writes से कहीं अधिक हैं।** श्रेणी वृक्ष, org charts, folder संरचनाएँ, और threaded टिप्पणियाँ हर अनुरोध पर पढ़ी जाती हैं और शायद ही कभी पुनर्गठित होती हैं।
- **गहराई असीमित है।** आप प्रति स्तर एक column नहीं जोड़ सकते।
- **उपवृक्ष queries हावी हैं।** “X के अधीन सब कुछ” और “X तक का पथ” सबसे अधिक पूछे जाने वाले दो प्रश्न हैं।
- **referential अखंडता मायने रखती है।** एक सादी `parent_id` foreign key डेटाबेस को गारंटी देने देती है कि हर parent मौजूद है। denormalized encodings उसमें से कुछ छोड़ देती हैं।
- **moves होते हैं।** कोई अंततः Headphones को Audio से Accessories में ले जाएगा, और पूरे उपवृक्ष को अनुसरण करना होगा।
- **indexes बजट हैं।** आप जो भी encoding चुनें उसे गर्म queries को index range scans में बदलना होगा, वरना वह कुछ नहीं ख़रीदती।

## समाधान

हर पंक्ति में एक `path` column जोड़ें। इसका मान root से स्वयं पंक्ति तक keys की सूची है, एक delimiter से जुड़ी और, परंपरा से, delimiters में लिपटी ताकि हर पथ एक से शुरू और समाप्त हो: Electronics `/1/` है, Audio `/1/4/` है, Headphones `/1/4/9/` है।

ऑपरेशन उस encoding से निकलते हैं:

- **एक बच्चा डालें**: parent का पथ पढ़ें और नए node की key जोड़ें।
- **X के वंशज**: हर पंक्ति जिसका पथ X के पथ से शुरू होता है। trailing delimiter के साथ, `/1/4/` दुर्घटनावश `/1/40/` से मेल नहीं खा सकता।
- **X के पूर्वज**: X के पथ को उसकी keys में विभाजित करें और उन्हें primary key द्वारा लाएँ, या हर पंक्ति माँगें जिसका पथ X के पथ का एक prefix है।
- **गहराई**: delimiters गिनें।
- **एक उपवृक्ष हिलाएँ**: एक `UPDATE` जो उससे शुरू होने वाली हर पंक्ति पर पुराने prefix को नए से बदलता है।
- **Depth-first क्रम**: पथ द्वारा क्रमबद्ध करें, बशर्ते keys strings के रूप में सही क्रमबद्ध हों (उन्हें एक निश्चित चौड़ाई तक pad करें)।

प्रतिभागी हैं:

- **Node table**: वृक्ष की पंक्तियाँ, हर एक अपनी key, एक पथ, और आमतौर पर अखंडता और सुविधा के लिए साथ रखे एक `parent_id` के साथ।
- **पथ column**: [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/) की गई वंशावली, indexed ताकि prefix खोजें range scans बनें।
- **वृक्ष सेवा**: पथ लिखने की अनुमति वाला एकमात्र कोड, ताकि inserts और moves हर पथ को संगत रखें।

## संरचना

```mermaid
flowchart TD
    E["Electronics<br/>path /1/"] --> A["Audio<br/>path /1/4/"]
    E --> C["Cameras<br/>path /1/5/"]
    A --> H["Headphones<br/>path /1/4/9/"]
    A --> S["Speakers<br/>path /1/4/12/"]
    H --> W["Wireless<br/>path /1/4/9/20/"]
    H --> D["Wired<br/>path /1/4/9/21/"]
```

हर node अपनी पूरी वंशावली ले जाता है। Audio का उपवृक्ष ठीक उन पंक्तियों का समूह है जिनका पथ `/1/4/` से शुरू होता है: स्वयं Audio, Headphones, Speakers, Wireless, और Wired। Wired का breadcrumb उसका पथ बाएँ से दाएँ पढ़ा गया है: 1, 4, 9, 21। किसी भी प्रश्न का उत्तर देने के लिए किसी query को मध्यवर्ती nodes पर जाने की ज़रूरत नहीं।

## उदाहरण

नीचे की सेवा `pg` driver का उपयोग करके PostgreSQL में एक श्रेणी वृक्ष रखती है। table अखंडता के लिए `parent_id` और queries के लिए `path` रखती है। `text_pattern_ops` operator class collation की परवाह किए बिना `LIKE 'prefix%'` को B-tree index उपयोग करवाती है।

```typescript
import pg from "pg";

// CREATE TABLE categories (
//   id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
//   parent_id bigint REFERENCES categories(id),
//   name      text NOT NULL,
//   path      text NOT NULL UNIQUE
// );
// CREATE INDEX categories_path_prefix ON categories (path text_pattern_ops);

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  path: string;
}

type Row = { id: string; parent_id: string | null; name: string; path: string };

const toCategory = (r: Row): Category => ({
  id: Number(r.id),
  parentId: r.parent_id === null ? null : Number(r.parent_id),
  name: r.name,
  path: r.path,
});

export class CategoryTree {
  constructor(private readonly pool: pg.Pool) {}

  async create(name: string, parentId: number | null): Promise<Category> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const parentPath = parentId === null ? "/" : await this.pathOf(client, parentId, true);
      // Insert first to obtain the generated id, then set the final path.
      const inserted = await client.query<{ id: string }>(
        "INSERT INTO categories (parent_id, name, path) VALUES ($1, $2, $3) RETURNING id",
        [parentId, name, `pending:${crypto.randomUUID()}`],
      );
      const id = inserted.rows[0].id;
      const result = await client.query<Row>(
        "UPDATE categories SET path = $1 WHERE id = $2 RETURNING *",
        [`${parentPath}${id}/`, id],
      );
      await client.query("COMMIT");
      return toCategory(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async subtree(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    // A constant prefix pattern lets the planner use the text_pattern_ops index.
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE path LIKE $1 ORDER BY path",
      [`${path}%`],
    );
    return rows.map(toCategory);
  }

  async breadcrumb(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    const ancestorIds = path.split("/").filter(Boolean).map(Number);
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE id = ANY($1::bigint[])",
      [ancestorIds],
    );
    const byId = new Map(rows.map((r) => [Number(r.id), toCategory(r)]));
    return ancestorIds.map((a) => byId.get(a)).filter((c): c is Category => c !== undefined);
  }

  async move(id: number, newParentId: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const oldPath = await this.pathOf(client, id, true);
      const parentPath = await this.pathOf(client, newParentId, true);
      if (parentPath.startsWith(oldPath)) {
        throw new Error(`Cannot move category ${id} under its own descendant ${newParentId}`);
      }
      const newPath = `${parentPath}${id}/`;
      await client.query(
        `UPDATE categories
            SET path = $2 || substring(path FROM length($1) + 1),
                parent_id = CASE WHEN id = $3 THEN $4 ELSE parent_id END
          WHERE path LIKE $1 || '%'`,
        [oldPath, newPath, id, newParentId],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async pathOf(db: pg.Pool | pg.PoolClient, id: number, lock: boolean): Promise<string> {
    const sql = `SELECT path FROM categories WHERE id = $1${lock ? " FOR UPDATE" : ""}`;
    const { rows } = await db.query<{ path: string }>(sql, [id]);
    if (rows.length === 0) throw new Error(`Category ${id} not found`);
    return rows[0].path;
  }
}
```

एक उत्पाद listing endpoint से इसका उपयोग ऐसा दिखता है:

```typescript
const tree = new CategoryTree(new pg.Pool({ connectionString: process.env.DATABASE_URL }));

const electronics = await tree.create("Electronics", null);
const audio = await tree.create("Audio", electronics.id);
const headphones = await tree.create("Headphones", audio.id);
await tree.create("Wireless", headphones.id);

// "All products in Audio, at any depth" is now one indexed query.
const audioIds = (await tree.subtree(audio.id)).map((c) => c.id);
console.log("Category ids under Audio:", audioIds);

const crumbs = await tree.breadcrumb(headphones.id);
console.log(crumbs.map((c) => c.name).join(" > ")); // Electronics > Audio > Headphones

const accessories = await tree.create("Accessories", null);
await tree.move(headphones.id, accessories.id); // Headphones and Wireless follow
```

तीन विवरण डिज़ाइन ले जाते हैं। trailing slash prefixes को असंदिग्ध रखता है। पढ़ी जा रही पंक्तियों पर `FOR UPDATE` उसी उपवृक्ष के समवर्ती moves को क्रमबद्ध करता है। और `move` में guard एक node को उसका अपना पूर्वज बनाने से इनकार करता है, जिसे अकेला पथ column नहीं रोक सकता।

## कब उपयोग करें

- पदानुक्रम जो पुनर्गठित होने से कहीं अधिक पढ़े जाते हैं: उत्पाद श्रेणियाँ, folder वृक्ष, org charts, भौगोलिक क्षेत्र, threaded टिप्पणियाँ।
- गर्म queries “X के अधीन सब कुछ” और “X तक का पथ” हैं, और आप उन्हें अकेले index scans के रूप में चाहते हैं।
- वृक्ष गहराई असीमित है लेकिन व्यवहार में मामूली (दसियों स्तर, हज़ारों नहीं)।
- आप MongoDB जैसे एक document भंडार पर हैं, जहाँ पुनरावर्ती joins भद्दे या अनुपस्थित हैं और एक string prefix query सस्ती है।
- आप debugging, logging, या URL slugs के लिए एक मानव-पठनीय वंशावली चाहते हैं।

## कब उपयोग न करें

- वृक्ष लगातार पुनर्गठित होता है। हर move हिलाए उपवृक्ष की हर पंक्ति फिर से लिखता है; एक [क्लोज़र टेबल](../क्लोज़र-टेबल/) या सादी [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) मंथन को बेहतर संभालती है।
- आपको हर पूर्वज link पर सख़्त referential अखंडता चाहिए। डेटाबेस जाँच नहीं सकता कि `/1/4/9/` वास्तविक पंक्तियों का नाम लेता है; एक closure table कर सकती है।
- graph एक वृक्ष नहीं है। दो parents वाले एक node (दो श्रेणियों में एक उत्पाद, दो managers वाला एक व्यक्ति) को एक अलग association table चाहिए, दो पथ नहीं।
- आपकी queries अधिकतर “X के प्रत्यक्ष बच्चे” हैं। एक indexed `parent_id` बिना अतिरिक्त मशीनरी के उसका उतना ही अच्छा उत्तर देता है।
- डेटाबेस पहले से अच्छी पुनरावर्ती queries देता है और वृक्ष छोटा है। कुछ सौ पंक्तियों पर एक पुनरावर्ती CTE पर्याप्त तेज़ है और schema को सामान्यीकृत रखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपवृक्ष और पूर्वज queries अकेली, index योग्य queries हैं | पथ denormalized हैं; डेटाबेस उनका सहीपन लागू नहीं कर सकता |
| समझने और आँख से निरीक्षण करने में आसान | एक उपवृक्ष हिलाना उसकी हर पंक्ति फिर से लिखता है |
| गहराई, breadcrumbs, और depth-first क्रम लगभग मुफ़्त में आते हैं | पथ लंबाई गहराई के साथ बढ़ती है; कुछ डेटाबेस indexed string लंबाई सीमित करते हैं |
| SQL और document भंडारों में समान रूप से काम करता है | string-क्रमबद्ध क्रम को संख्यात्मक क्रम से मेल खाने के लिए zero-padded keys चाहिए |
| inserts केवल नई पंक्ति छूते हैं | समवर्ती moves को दूषित prefixes से बचने के लिए locking चाहिए |

केंद्रीय तनाव read गति और write अखंडता के बीच है। पथ column “यह node कहाँ है?” का एक cached उत्तर है, और हर cache की तरह यह पुराना हो सकता है अगर वृक्ष सेवा के अलावा कुछ और इसे लिखे। हर write को एक कोड पथ से गुज़ारकर, `parent_id` को सामान्यीकृत सत्य के स्रोत के रूप में रखकर, और एक आवधिक संगति जाँच जोड़कर इसे स्वीकार करें जो `parent_id` से पथों की पुनः गणना करती है और विचलन की रिपोर्ट करती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चार पदानुक्रम मॉडलों को जान-बूझकर चुनें।** [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) सबसे सरल और writes के लिए सर्वश्रेष्ठ है। [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/) बहुत तेज़ उपवृक्ष reads देता है लेकिन हर insert को वृक्ष के एक बड़े हिस्से को फिर से क्रमांकित करवाता है। [क्लोज़र टेबल](../क्लोज़र-टेबल/) हर पूर्वज-वंशज जोड़ी को एक अलग table में संग्रहीत करती है, जो सबसे ख़राब स्थिति में द्विघात भंडारण की क़ीमत पर अखंडता और लचीलापन देती है। Materialized Path उनके बीच बैठता है: सस्ते inserts, सस्ते reads, मध्यम रूप से महँगे moves।
- **जब आपके पास हो तो मूल type उपयोग करें।** PostgreSQL का `ltree` `Electronics.Audio.Headphones` जैसे labels संग्रहीत करता है, GiST indexes का समर्थन करता है, और उसमें पूर्वज (`@>`) और वंशज (`<@`) operators हैं। SQL Server का `hierarchyid` type `IsDescendantOf` जैसे अंतर्निहित methods के साथ एक संक्षिप्त binary materialized path है।
- **स्थिर keys उपयोग करें, नाम नहीं।** प्रदर्शन नामों से बना एक पथ पहली बार टूटता है जब कोई एक श्रेणी का नाम बदलता है। surrogate keys कभी नहीं बदलतीं।
- **क्रम के लिए pad करें।** अगर आपको भाई-बहन क्रम उत्पन्न करने के लिए `ORDER BY path` चाहिए, तो निश्चित-चौड़ाई segments (`/0001/0004/`) या प्रति स्तर एक sort key संग्रहीत करें।
- **wildcards को escape करें।** अगर segments में `%` या `_` हो सकते हैं, तो एक `LIKE` pattern बनाने से पहले उन्हें escape करें। संख्यात्मक keys समस्या से पूरी तरह बचती हैं।
- **collation पर नज़र रखें।** कुछ collations विराम चिह्नों को अनदेखा करते हैं या गैर-bytewise तुलना करते हैं, जो prefix range scans तोड़ता है; एक binary या C collation, या `text_pattern_ops` जैसी एक operator class उपयोग करें।
- **move पथ को सबसे कठिन परखें।** property-आधारित tests जो यादृच्छिक रूप से nodes बनाते और हिलाते हैं, फिर `parent_id` से हर पथ की पुनः गणना करते और तुलना करते हैं, लगभग हर bug पकड़ते हैं।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल का `ltree` extension समर्पित operators और index समर्थन के साथ labeled materialized paths लागू करता है।
- एसक्यूएल Server का `hierarchyid` डेटा type root से एक node की स्थिति को एक संक्षिप्त binary रूप में encode करता है।
- मोंगोडीबी का डेटा मॉडलिंग दस्तावेज़ीकरण materialized paths को अपने वृक्ष पैटर्नों में से एक के रूप में वर्णित करता है।
- डीजैंगो Treebeard nested set और adjacency list कार्यान्वयनों के साथ एक materialized path वृक्ष (`MP_Node`) देता है।
- फ़ाइल सिस्टम API स्तर पर वही विचार उजागर करते हैं: एक file का पूर्ण पथ उसकी materialized वंशावली है।

## संबंधित पैटर्न

- [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/): सामान्यीकृत आधार रेखा; सत्य के स्रोत के रूप में उसका `parent_id` पथ के बगल में रखें।
- [क्लोज़र टेबल](../क्लोज़र-टेबल/): हर पूर्वज संबंध को उसकी अपनी पंक्ति के रूप में संग्रहीत करती है, अखंडता और सस्ते moves के लिए भंडारण का सौदा करती हुई।
- [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/): वृक्ष को बाएँ और दाएँ संख्याओं के रूप में encode करता है; कुछ reads के लिए तेज़, inserts के लिए कहीं बदतर।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): वह सामान्य तकनीक जिसे यह पैटर्न पदानुक्रमों पर लागू करता है।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): प्राथमिक डेटा के बगल में एक query-आकार की द्वितीयक संरचना जोड़ने का एक और तरीक़ा।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): query परिणामों को प्रति पंक्ति के बजाय view स्तर पर पहले से गणना करता है।

## संदर्भ और आगे पढ़ने के लिए

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, दूसरा संस्करण, Morgan Kaufmann, 2012। SQL में वृक्ष encodings का मानक सर्वेक्षण, path enumeration सहित।
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010, अध्याय “Naive Trees”। adjacency list, path enumeration, nested sets, और closure table की तुलना करती है।
- PostgreSQL दस्तावेज़ीकरण, “ltree: hierarchical tree-like data type”। <https://www.postgresql.org/docs/current/ltree.html>
- Microsoft, “Hierarchical data (SQL Server)”, SQL Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- MongoDB दस्तावेज़ीकरण, “Model Tree Structures with Materialized Paths”। <https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-materialized-paths/>
- Wikipedia, “Tree (abstract data type)”। <https://en.wikipedia.org/wiki/Tree_(abstract_data_type)>
