---
title: क्लोज़र टेबल
slug: क्लोज़र-टेबल
category: data
kind: pattern
summary: एक वृक्ष को एक अलग table के रूप में संग्रहीत करें जिसमें हर पूर्वज और वंशज जोड़ी हो, ताकि उपवृक्ष और पूर्वज queries पुनरावृत्ति के बिना सरल joins बनें।
aliases:
  - क्लोज़र टेबल
  - संवरण तालिका
  - ट्रांज़िटिव क्लोज़र टेबल
  - पूर्वज तालिका
  - ब्रिज टेबल
  - Closure Table
  - Transitive closure table
  - Ancestor table
  - Bridge table (for hierarchies)
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - एडजेसेंसी-लिस्ट
  - नेस्टेड-सेट-मॉडल
  - मटीरियलाइज़्ड-पाथ
  - एसोसिएशन-टेबल-मैपिंग
  - डीनॉर्मलाइज़ेशन
  - इंडेक्स-टेबल
---
# क्लोज़र टेबल

## सारांश

एक closure table एक पदानुक्रम को पथों के एक समूह के रूप में संग्रहीत करती है: nodes की हर जोड़ी के लिए एक पंक्ति जहाँ एक दूसरे का पूर्वज है, हर node को स्वयं से जोड़ने वाली एक पंक्ति सहित, आमतौर पर उनके बीच की दूरी के साथ। एक पूरा उपवृक्ष या root तक का पूरा पथ माँगना पुनरावृत्ति के बिना एक अकेला indexed join बन जाता है। Bill Karwin ने नाम लोकप्रिय बनाया और *SQL Antipatterns* में इसे सबसे बहुमुखी relational वृक्ष मॉडल के रूप में अनुशंसित किया, अतिरिक्त भंडारण और बहु-पंक्ति writes की क़ीमत पर।

## अन्य नाम

ट्रांज़िटिव क्लोज़र टेबल (transitive closure table), पूर्वज तालिका (ancestor table), पथ तालिका (path table)। dimensional मॉडलिंग में एक समान संरचना को एक hierarchy bridge table कहा जाता है। नाम parent संबंध के [transitive closure](https://en.wikipedia.org/wiki/Transitive_closure) से आता है: parent links का अनुसरण करके पहुँचने योग्य हर जोड़ी।

## उद्देश्य

एक वृक्ष की पहुँच क्षमता को एक table में पहले से गणना करें ताकि पूर्वज, वंशज, और गहराई queries सादे joins हों जिन्हें कोई भी relational डेटाबेस index कर सके, जबकि साधारण foreign keys के ज़रिए referential अखंडता रखें।

## समस्या

आप एक चर्चा forum चलाते हैं। threads किसी भी गहराई तक उत्तरों को नेस्ट कर सकते हैं। thread पृष्ठ एक टिप्पणी और उसके सभी उत्तर, क्रम में, दिखाता है। moderation उपकरण को “इस टिप्पणी और उसके नीचे की हर चीज़ को हटाएँ” चाहिए। notifications सेवा को एक नए उत्तर का हर पूर्वज चाहिए, ताकि वह ऊपर के हर लेखक को बता सके कि किसी ने उनके उपthread में उत्तर दिया। analytics टीम ranking के लिए प्रति टिप्पणी, सभी गहराइयों पर, उत्तर गिनतियाँ चाहती है।

एक [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) (प्रति टिप्पणी एक `parent_id`) के साथ, इनमें से हर एक एक पुनरावर्ती query है। वह काम करता है, लेकिन thread पृष्ठ site पर सबसे गर्म पृष्ठ है और threads हज़ारों टिप्पणियों तक पहुँच सकते हैं; हर पृष्ठ view के लिए एक पुनरावर्ती query चलाना, साथ में हर notification के लिए एक और, डेटाबेस पर वास्तविक भार डालता है। एक [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/) reads को तेज़ बनाएगा, लेकिन टिप्पणियाँ लगातार डाली जाती हैं, और हर nested set insert table के एक बड़े हिस्से को फिर से क्रमांकित करता है।

आपको एक join जितने सस्ते reads और inserts चाहिए जो forum के बढ़ने पर सस्ते रहें।

## संदर्भ और प्रभावी कारक

- **reads हावी हैं,** लेकिन writes भी बार-बार हैं: नई टिप्पणियाँ हर समय आती हैं।
- **queries दोनों तरफ़ जाती हैं:** नीचे (उपवृक्ष) और ऊपर (पूर्वज), अक्सर गहराई द्वारा छानी गई।
- **पुनरावृत्ति पैमाने पर महँगी है** या कुछ query पथों में अनुपलब्ध है (एक ORM जो इसे व्यक्त नहीं कर सकता, एक रिपोर्टिंग उपकरण)।
- **अखंडता foreign keys से लागू करने योग्य होनी चाहिए,** जो अंतराल-आधारित मॉडल नहीं दे सकते।
- **भंडारण सस्ता है,** लेकिन मुफ़्त नहीं: पथ पंक्तियों की संख्या गहराई के साथ बढ़ती है।
- **moves दुर्लभ हैं** अधिकांश domains में (टिप्पणियाँ लगभग कभी नहीं हिलतीं), लेकिन कुछ domains (श्रेणियाँ, folders) को उनकी ज़रूरत है।

## समाधान

nodes को उनकी अपनी table में रखें और एक दूसरी table, closure table, तीन columns के साथ जोड़ें:

- `ancestor`: एक node id।
- `descendant`: एक node id जो वृक्ष में `ancestor` के नीचे है, या उसके बराबर है।
- `depth`: उन्हें कितने स्तर अलग करते हैं (self पंक्ति के लिए 0, एक प्रत्यक्ष बच्चे के लिए 1)।

दोनों id columns node table की foreign keys हैं, और `(ancestor, descendant)` primary key है। फिर:

- **X का उपवृक्ष:** nodes को `WHERE ancestor = X` पथों से जोड़ें।
- **X के पूर्वज:** `WHERE descendant = X`, एक breadcrumb के लिए गहराई अवरोही द्वारा क्रमित।
- **X के बच्चे:** `WHERE ancestor = X AND depth = 1`।
- **P के अधीन एक leaf डालें:** P पर समाप्त होने वाले हर पथ को कॉपी करें, उसे गहराई प्लस एक के साथ नए node की ओर इंगित करते हुए, और self पंक्ति जोड़ें।
- **एक उपवृक्ष हटाएँ:** हर पथ हटाएँ जिसका वंशज उपवृक्ष में है, फिर nodes।
- **एक उपवृक्ष हिलाएँ:** उन पथों को हटाएँ जो उपवृक्ष को उसके पुराने पूर्वजों से जोड़ते हैं, फिर नए parent के पूर्वजों का उपवृक्ष के nodes के साथ cross product डालें।

कई कार्यान्वयन node table पर एक `parent_id` column भी रखते हैं। adjacency list तब संरचना के लिए सत्य का स्रोत है, और closure table एक व्युत्पन्न index है जिसे किसी भी समय उससे फिर से बनाया जा सकता है।

## संरचना

```mermaid
flowchart LR
    subgraph Tree["Comment tree"]
        C1((1)) --> C2((2))
        C2 --> C3((3))
        C1 --> C4((4))
    end
    subgraph Paths["comment_path (ancestor, descendant, depth)"]
        direction TB
        P1["1,1,0 . 1,2,1 . 1,3,2 . 1,4,1"]
        P2["2,2,0 . 2,3,1"]
        P3["3,3,0"]
        P4["4,4,0"]
    end
    Tree -.->|"every reachable pair"| Paths
```

चार टिप्पणियों के एक वृक्ष के लिए, closure table नौ पंक्तियाँ रखती है: चार self पंक्तियाँ और हर पूर्वज और वंशज जोड़ी के लिए एक पंक्ति। टिप्पणी 2 का उपवृक्ष ancestor 2 वाली पंक्तियाँ हैं (टिप्पणियाँ 2 और 3)। टिप्पणी 3 के पूर्वज descendant 3 वाली पंक्तियाँ हैं (टिप्पणियाँ 1, 2, और 3)। किसी भी query को यह जानने की ज़रूरत नहीं कि वृक्ष कितना गहरा है।

## उदाहरण

PostgreSQL में tables:

```sql
CREATE TABLE comment (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL,
  parent_id  bigint REFERENCES comment(id),
  author_id  bigint NOT NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE comment_path (
  ancestor   bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  descendant bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  depth      integer NOT NULL CHECK (depth >= 0),
  PRIMARY KEY (ancestor, descendant)
);
CREATE INDEX comment_path_descendant_idx ON comment_path (descendant, ancestor);
```

repository transactions के अंदर दोनों tables को संगत रखती है:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface CommentRow {
  id: number;
  parentId: number | null;
  authorId: number;
  body: string;
  depth: number;
}

export class InvalidMoveError extends Error {}

export class CommentTree {
  constructor(private readonly db: Db) {}

  async reply(threadId: number, parentId: number | null, authorId: number, body: string): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ id: number }>(
        "INSERT INTO comment (thread_id, parent_id, author_id, body) VALUES ($1, $2, $3, $4) RETURNING id",
        [threadId, parentId, authorId, body],
      );
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT ancestor, $1, depth + 1 FROM comment_path WHERE descendant = $2
         UNION ALL
         SELECT $1, $1, 0`,
        [row.id, parentId],
      );
      return row.id;
    });
  }

  /** The comment and every reply beneath it, with depth relative to the comment. */
  async subtree(commentId: number): Promise<CommentRow[]> {
    return this.db.query<CommentRow>(
      `SELECT c.id, c.parent_id AS "parentId", c.author_id AS "authorId", c.body, p.depth
         FROM comment_path p JOIN comment c ON c.id = p.descendant
        WHERE p.ancestor = $1
        ORDER BY p.depth, c.created_at`,
      [commentId],
    );
  }

  /** Authors of every comment above this one, nearest first, for reply notifications. */
  async upstreamAuthors(commentId: number): Promise<number[]> {
    const rows = await this.db.query<{ authorId: number }>(
      `SELECT c.author_id AS "authorId"
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE p.descendant = $1 AND p.depth > 0
        ORDER BY p.depth`,
      [commentId],
    );
    return [...new Set(rows.map((r) => r.authorId))];
  }

  async replyCounts(threadId: number): Promise<Map<number, number>> {
    const rows = await this.db.query<{ id: number; replies: number }>(
      `SELECT p.ancestor AS id, count(*)::int - 1 AS replies
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE c.thread_id = $1
        GROUP BY p.ancestor`,
      [threadId],
    );
    return new Map(rows.map((r) => [r.id, r.replies]));
  }

  async deleteSubtree(commentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `DELETE FROM comment WHERE id IN (
           SELECT descendant FROM comment_path WHERE ancestor = $1
         )`,
        [commentId],
      ); // path rows go with them through ON DELETE CASCADE
    });
  }

  /** Re-parent a comment and its replies, for example when a moderator fixes a misplaced reply. */
  async move(commentId: number, newParentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE comment_path IN SHARE ROW EXCLUSIVE MODE");
      const inside = await tx.query(
        "SELECT 1 FROM comment_path WHERE ancestor = $1 AND descendant = $2",
        [commentId, newParentId],
      );
      if (inside.length > 0) throw new InvalidMoveError("Cannot move a comment beneath its own reply");

      // Disconnect the subtree from its old ancestors (keep paths inside the subtree).
      await tx.query(
        `DELETE FROM comment_path
          WHERE descendant IN (SELECT descendant FROM comment_path WHERE ancestor = $1)
            AND ancestor IN (SELECT ancestor FROM comment_path WHERE descendant = $1 AND ancestor <> $1)`,
        [commentId],
      );
      // Connect every new ancestor to every node in the subtree.
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT up.ancestor, down.descendant, up.depth + down.depth + 1
           FROM comment_path up CROSS JOIN comment_path down
          WHERE up.descendant = $2 AND down.ancestor = $1`,
        [commentId, newParentId],
      );
      await tx.query("UPDATE comment SET parent_id = $1 WHERE id = $2", [newParentId, commentId]);
    });
  }
}
```

एक उत्तर post करने के लिए एक अनुरोध handler closure table का दो बार उपयोग करता है: एक बार डालने के लिए, और एक बार यह खोजने के लिए कि किसे सूचित करना है।

```typescript
declare const db: Db;
declare function notify(userIds: number[], message: string): Promise<void>;

const comments = new CommentTree(db);

export async function postReply(threadId: number, parentId: number, authorId: number, body: string) {
  const id = await comments.reply(threadId, parentId, authorId, body);
  const upstream = (await comments.upstreamAuthors(id)).filter((a) => a !== authorId);
  await notify(upstream, `New reply in a discussion you joined (comment ${id})`);
  return { id, notified: upstream.length };
}

const thread = await comments.subtree(1001);
const counts = await comments.replyCounts(42);
console.log(thread.length, counts.get(1001));
```

हर read एक indexed column पर एक join है। insert उतनी पथ पंक्तियाँ कॉपी करता है जितने नई टिप्पणी के पूर्वज हैं, इसलिए गहराई 6 पर एक उत्तर 7 पंक्तियाँ लिखता है: छोटा, पूर्वानुमेय, और thread कितना बड़ा है इससे स्वतंत्र।

## कब उपयोग करें

- read-भारी पदानुक्रम जहाँ आप अक्सर पूरे उपवृक्ष और पूर्वज श्रृंखलाएँ query करते हैं: टिप्पणी threads, उत्पाद श्रेणियाँ, संगठनात्मक इकाइयाँ, अनुमति विरासत।
- आपको दोनों दिशाएँ (ऊपर और नीचे) और गहराई filters, कुशलता से, चाहिए।
- आप वास्तविक foreign keys के ज़रिए पदानुक्रम पर referential अखंडता चाहते हैं।
- पुनरावर्ती queries बहुत धीमी हैं, या उस कोड पथ में उपलब्ध नहीं जिसे उनकी ज़रूरत है।
- inserts बार-बार हैं और moves दुर्लभ, या moves छोटे उपवृक्षों को छूते हैं।

## कब उपयोग न करें

- छोटे वृक्ष, या कार्यभार जहाँ एक [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) पर पुनरावर्ती queries पहले से पर्याप्त तेज़ हैं। अतिरिक्त table तब शुद्ध जटिलता है।
- बड़े उपवृक्षों के बार-बार moves के साथ बहुत गहरे वृक्ष। एक move उपवृक्ष आकार गुणा पूर्वज गिनती के अनुपात में पंक्तियाँ फिर से लिखता है।
- आपको पूरे वृक्ष का तेज़ क्रमित traversal चाहिए (प्रदर्शन क्रम में एक पूरा नेस्टेड menu)। एक [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/) या [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/) अधिक स्वाभाविक रूप से क्रमबद्ध होता है।
- भंडारण तंग है और वृक्ष गहरे हैं: *d* nodes की एक अकेली श्रृंखला को लगभग *d* वर्ग भाग दो पथ पंक्तियाँ चाहिए।
- संरचना चक्रों वाला एक सामान्य graph है। एक closure table एक वृक्ष या, अधिकतम, एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) मानती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपवृक्ष और पूर्वज queries अकेले गैर-पुनरावर्ती joins हैं | अतिरिक्त table, आमतौर पर node table के आकार का कई गुना |
| insert लागत केवल नए node की गहराई पर निर्भर करती है | moves कई पथ पंक्तियाँ फिर से लिखते हैं |
| foreign keys पथों को nodes के साथ संगत रखती हैं | दो tables को तालमेल में रहना होगा; bugs मौन असंगतियाँ बनाते हैं |
| गहराई filters (“केवल पोते-पोतियाँ”) तुच्छ हैं | भाई-बहन क्रम को एक अतिरिक्त column चाहिए, दूसरे मॉडलों की तरह |
| कई parents वाले nodes (DAGs) तक स्वाभाविक रूप से विस्तारित होता है | हर write को दोनों tables में फैला एक transaction चाहिए |

केंद्रीय तनाव read सरलता और व्युत्पन्न डेटा बनाए रखने की लागत के बीच है। closure table “कौन किसके ऊपर या नीचे है” का एक पहले से गणना किया उत्तर है, और हर पूर्व-गणना की तरह इसे वृक्ष बदलने पर सही रखना होगा। यह स्पष्ट रूप से जीतता है जब reads बार-बार और moves दुर्लभ हों। विचलन के विरुद्ध सबसे अच्छी सुरक्षा सत्य के स्रोत के रूप में एक `parent_id` रखना, closure table को उसी transaction में बनाए रखना (application कोड या एक trigger में), और एक job रखना है जो parent संदर्भों से इसे फिर से बना और तुलना कर सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा self पंक्ति शामिल करें** (गहराई 0)। यह उपवृक्ष queries को विशेष मामलों के बिना root शामिल करने देता है और insert और move statements को काम करवाता है।
- **दोनों दिशाओं को index करें:** `(ancestor, descendant)` पर primary key उपवृक्ष queries की सेवा करती है; `(descendant, ancestor)` पर एक दूसरा index पूर्वज queries की सेवा करता है।
- **गहराई संग्रहीत करें।** इसकी लागत एक integer है और यह केवल-बच्चे queries, क्रम में breadcrumbs, और indentation सक्षम करती है।
- **संरचनात्मक बदलावों को क्रमबद्ध करें** एक lock या serializable transactions के साथ। वरना दो समवर्ती moves एक चक्र या दोहरे पथ बना सकते हैं।
- **संदेह हो तो शुरू से फिर से बनाएँ।** `parent_id` पर एक पुनरावर्ती query पूरी closure table फिर से उत्पन्न कर सकती है; इसे tests में और एक आवधिक संगति जाँच में चलाएँ।
- **triggers या application कोड।** triggers हर लेखक को ईमानदार रखते हैं; application कोड परखने और पढ़ने में आसान है। एक चुनें और उन्हें न मिलाएँ।
- **directed acyclic graphs को पथ गिनतियाँ चाहिए।** जब एक node के कई parents हो सकते हैं, तो वही जोड़ी कई पथों से पहुँचने योग्य हो सकती है; एक पथ गिनती संग्रहीत करें ताकि एक edge हटाना उन जोड़ियों को न हटाए जो अभी भी दूसरे तरीक़े से पहुँचने योग्य हैं।

## ज्ञात उपयोग

- रूबी on Rails के लिए `closure_tree` gem एक parent संदर्भ के साथ एक closure table (वह इसे hierarchy table कहता है) बनाए रखता है।
- किम्बॉल-शैली data warehouses असमान संगठनात्मक पदानुक्रमों पर तथ्यों को roll up करने के लिए hierarchy bridge tables, वही संरचना, उपयोग करते हैं।
- बिल Karwin की *SQL Antipatterns* वृक्षों के लिए अपने अनुशंसित समाधान के रूप में एक closure table के साथ एक टिप्पणी thread उपयोग करती है।
- पीएचपी के लिए Doctrine Extensions वृक्ष entities के लिए एक closure table रणनीति देता है।

## संबंधित पैटर्न

- [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/): न्यूनतम मॉडल और सत्य का सामान्य स्रोत; closure table अक्सर इससे निकाली जाती है।
- [नेस्टेड सेट मॉडल](../नेस्टेड-सेट-मॉडल/): गैर-पुनरावर्ती उपवृक्ष reads भी देता है, लेकिन बिना foreign keys और महँगे inserts के साथ।
- [मटीरियलाइज़्ड पाथ](../मटीरियलाइज़्ड-पाथ/): पूर्वज श्रृंखला को कई पंक्तियों के बजाय एक string column में संग्रहीत करता है।
- [एसोसिएशन टेबल मैपिंग](../एसोसिएशन-टेबल-मैपिंग/): closure table संरचनात्मक रूप से एक node table और स्वयं के बीच एक many-to-many link table है।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): एक index table की तरह, यह एक द्वितीयक संरचना है जो विशिष्ट queries को तेज़ बनाने के लिए मौजूद है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): closure table denormalization का एक अनुशासित, बाधा-जाँचा रूप है।

## संदर्भ और आगे पढ़ने के लिए

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, अध्याय “Naive Trees”, जो closure table को एक समाधान के रूप में प्रस्तुत करता है। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, दूसरा संस्करण, Morgan Kaufmann, 2012। <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013, hierarchy bridge tables पर।
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006।
- Wikipedia, “Transitive closure”। <https://en.wikipedia.org/wiki/Transitive_closure>
- PostgreSQL दस्तावेज़ीकरण, “WITH Queries (Common Table Expressions)”, parent संदर्भों से एक closure table फिर से बनाने के लिए। <https://www.postgresql.org/docs/current/queries-with.html>
- closure_tree, Ruby gem स्रोत और दस्तावेज़ीकरण। <https://github.com/ClosureTree/closure_tree>
