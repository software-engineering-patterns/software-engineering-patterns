---
title: पैरामीटराइज़्ड क्वेरी
slug: पैरामीटराइज़्ड-क्वेरी
category: security
kind: pattern
summary: SQL statement और उसके डेटा को डेटाबेस पर अलग-अलग भेजें, statement में placeholders के साथ, ताकि उपयोगकर्ता-प्रदत्त मान कभी SQL के रूप में parse न हो सकें।
aliases:
  - पैरामीटरयुक्त क्वेरी
  - पैरामीटराइज़्ड क्वेरी
  - प्रिपेयर्ड स्टेटमेंट
  - बाइंड वेरिएबल्स
  - क्वेरी पैरामीटरीकरण
  - Parameterized Query
  - Prepared Statement
  - Bind Variables
  - Query Parameterization
tags:
  - sql-injection
  - injection
  - owasp
  - databases
related:
  - इनपुट-वैलिडेशन
  - आउटपुट-एन्कोडिंग
  - क्वेरी-ऑब्जेक्ट
  - रिपॉज़िटरी
  - डिफ़ेंस-इन-डेप्थ
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - डिफ़ॉल्ट-रूप-से-सुरक्षित
---
# पैरामीटराइज़्ड क्वेरी

## सारांश

एक parameterized query एक SQL statement के आकार को कोड में स्थिर रखती है और उपयोगकर्ता-प्रदत्त मानों को डेटाबेस को अलग parameters के रूप में पास करती है, statement में `$1` या `?` जैसे placeholders से चिह्नित। डेटाबेस पहले statement को parse करता है और बाद में मानों को bind करता है, इसलिए एक मान कभी केवल एक मान ही हो सकता है। यह [SQL injection](https://en.wikipedia.org/wiki/SQL_injection) के विरुद्ध मानक, विश्वसनीय बचाव है।

## अन्य नाम

प्रिपेयर्ड स्टेटमेंट (prepared statement; सख़्ती से, एक statement जिसे डेटाबेस एक बार parse करता है और कई बार execute करता है; अधिकांश prepared-statement APIs parameterized हैं), बाइंड वेरिएबल्स (bind variables, Oracle का शब्द), क्वेरी पैरामीटरीकरण (query parameterization)।

## उद्देश्य

डेटाबेस पहुँच में कोड को डेटा से अलग करें, ताकि कोई भी इनपुट, चाहे कितना भी गढ़ा गया हो, यह न बदल सके कि एक query क्या करती है।

## समस्या

एक store के back office में order इतिहास screen की कल्पना करें। support agents ग्राहक email से खोजते हैं, स्थिति से छानते हैं, और तिथि या कुल से sort करते हैं। पहला कार्यान्वयन जोड़कर SQL बनाता है:

```typescript
const sql = "SELECT id, email, status, total_cents FROM orders WHERE email = '" + email +
  "' AND status = '" + status + "' ORDER BY " + sortColumn;
```

यह demo में काम करता है। फिर O'Brien नाम का एक ग्राहक अपने ऑर्डर नहीं देख सकता, क्योंकि apostrophe string literal को समाप्त कर देता है और query विफल हो जाती है। एक जिज्ञासु उपयोगकर्ता email box में `' OR '1'='1` टाइप करता है और सिस्टम का हर ऑर्डर देखता है। कोई और `'; UPDATE orders SET status = 'refunded' --` आज़माता है, और क्या वह चलता है यह केवल इस पर निर्भर है कि क्या driver प्रति कॉल कई statements की अनुमति देता है। `sortColumn=(SELECT password_hash FROM staff LIMIT 1)` वाला एक अनुरोध त्रुटि संदेशों के ज़रिए डेटाबेस की जाँच करता है।

टीम `replace(/'/g, "''")` से उद्धरण चिह्नों को escape करने की कोशिश करती है। वह O'Brien को ठीक करता है, और कुछ डेटाबेस configurations और multibyte वर्ण समूहों में backslash चालों के विरुद्ध, संख्यात्मक fields के विरुद्ध जहाँ कोई उद्धरण चिह्न शामिल नहीं, और `ORDER BY` clause के विरुद्ध विफल होता है, जिसमें escaping बिल्कुल मदद नहीं कर सकता। हर नई query भूलने का एक और मौक़ा है।

## संदर्भ और प्रभावी कारक

- **SQL एक भाषा है, और जोड़ना programs बनाता है।** text में जोड़ा कोई भी मान उस program का हिस्सा बन जाता है जिसे डेटाबेस compile करता है।
- **Escaping संदर्भ-निर्भर और नाज़ुक है।** यह डेटाबेस, इसके वर्ण समूह, standard-conforming strings जैसी server settings, और इस पर निर्भर है कि मान एक string, एक संख्या, या एक पहचानकर्ता में बैठता है।
- **queries अक्सर गतिशील होती हैं।** search screens शर्तों के साथ filters जोड़ती हैं और उपयोगकर्ताओं को sort क्रम चुनने देती हैं, जो developers को वापस string बनाने की ओर लुभाता है।
- **कुछ हिस्से parameters नहीं हो सकते।** table नाम, column नाम, sort दिशाएँ, और SQL keywords संरचना हैं, डेटा नहीं, और कोई placeholder उनका स्थान नहीं ले सकता।
- **प्रदर्शन और सही होना भी मायने रखते हैं।** डेटाबेस एक parameterized statement के [query plan](https://en.wikipedia.org/wiki/Query_plan) को cache कर सकते हैं, और typed parameters तिथियों और दशमलवों के साथ रूपांतरण bugs से बचते हैं।

## समाधान

SQL statement को वहाँ placeholders के साथ लिखें जहाँ मान जाते हैं, और मानों को driver को एक अलग array के रूप में सौंपें। driver statement text और parameters को डेटाबेस पर अलग से भेजता है (उदाहरण के लिए, PostgreSQL के extended query protocol में, अलग parse और bind चरणों के रूप में), या, कुछ client libraries में, उन्हें सटीक server के लिए सही escaping के साथ प्रतिस्थापित करता है। किसी भी तरह, डेटाबेस मानों को देखने से पहले statement को parse करता है।

query के उन हिस्सों के लिए जो parameters नहीं हो सकते, उपयोगकर्ता विकल्पों को कोड में SQL टुकड़ों की एक निश्चित अनुमति-सूची पर map करें। उपयोगकर्ता `"newest"` जैसी एक key चुनता है; आपका कोड इसे `created_at DESC` में अनुवाद करता है। उपयोगकर्ता पाठ कभी SQL string तक नहीं पहुँचता।

प्रतिभागी हैं:

- **Statement template**: placeholders वाला SQL text, developers द्वारा लिखा और build समय पर स्थिर या केवल कोड के टुकड़ों से जोड़ा गया।
- **Parameters**: मान, स्थिति या नाम द्वारा bound, driver द्वारा typed।
- **Driver**: statement और parameters को अलग से ले जाता है, या उन्हें सुरक्षित रूप से प्रतिस्थापित करता है।
- **डेटाबेस**: statement को parse और plan करता है, फिर इसे bound मानों के साथ execute करता है।
- **पहचानकर्ता अनुमति-सूची**: उपयोगकर्ता विकल्पों को ज्ञात column नामों, sort दिशाओं, और दूसरे संरचनात्मक टुकड़ों पर map करती है।

एक parameterized query [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/) से अलग है: encoding डेटा को एक अकेली string में अंतर्निहित करने के लिए सुरक्षित बनाता है, जबकि parameterization एक अलग चैनल उपयोग करके अंतर्निहित करने से पूरी तरह बचता है। यह [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/) से भी अलग है, जो एक उपयोगी अतिरिक्त परत है लेकिन मुख्य बचाव नहीं हो सकता, क्योंकि O'Brien जैसे वैध डेटा में SQL metacharacters होते हैं। और यह [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) या [रिपॉज़िटरी](../रिपॉज़िटरी/) से निचले स्तर की है: वे queries को व्यवस्थित करते हैं, और उनके कार्यान्वयनों को नीचे parameterize करना चाहिए।

## संरचना

```mermaid
sequenceDiagram
    participant App as Order search
    participant Driver as Database driver
    participant DB as PostgreSQL
    App->>Driver: text "... WHERE email = $1 AND status = ANY($2)", values [email, statuses]
    Driver->>DB: Parse (statement text only)
    DB-->>Driver: statement parsed
    Driver->>DB: Bind ($1, $2 as typed values)
    Driver->>DB: Execute
    DB-->>App: rows
```

statement किसी भी उपयोगकर्ता डेटा से पहले तार पार करता है। जब तक मान आते हैं, डेटाबेस पहले ही तय कर चुका होता है कि statement के कौन से हिस्से keywords, पहचानकर्ता, और operators हैं, इसलिए एक मान के अंदर एक उद्धरण चिह्न या semicolon एक string में बस एक वर्ण है। drivers जो client पर मान प्रतिस्थापित करते हैं इन चरणों को एक संदेश में संकुचित करते हैं, लेकिन आपके कोड में पृथक्करण फिर भी बना रहता है।

## उदाहरण

उदाहरण लोकप्रिय node-postgres client के आकार का एक न्यूनतम डेटाबेस interface उपयोग करता है (`$1`, `$2` placeholders के साथ `query(text, values)`)। एक छोटा builder वैकल्पिक filters होने पर placeholder क्रमांकन सही रखता है, जहाँ हाथ से लिखा parameterization आमतौर पर टूटता है।

```typescript
interface Db {
  query<Row>(text: string, values: readonly unknown[]): Promise<{ rows: Row[] }>;
}

class SqlBuilder {
  private readonly parts: string[] = [];
  private readonly values: unknown[] = [];

  // Appends a fragment written in code; each "?" becomes the next $n placeholder.
  add(fragment: string, ...params: unknown[]): this {
    let i = 0;
    const text = fragment.replace(/\?/g, () => {
      if (i >= params.length) throw new Error(`Too few parameters for: ${fragment}`);
      this.values.push(params[i++]);
      return `$${this.values.length}`;
    });
    if (i !== params.length) throw new Error(`Too many parameters for: ${fragment}`);
    this.parts.push(text);
    return this;
  }

  build(): { text: string; values: readonly unknown[] } {
    return { text: this.parts.join(" "), values: [...this.values] };
  }
}

// Escape LIKE wildcards so a user's "%" matches a literal percent sign.
const likeContains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

const SORTS = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  largest: "total_cents DESC, id DESC",
} as const;

type OrderStatus = "pending" | "paid" | "shipped" | "refunded";

interface OrderSearch {
  email?: string;
  statuses?: OrderStatus[];
  noteContains?: string;
  placedAfter?: Date;
  sort: keyof typeof SORTS;
  limit: number;
}

interface OrderRow { id: string; email: string; status: OrderStatus; total_cents: number; created_at: Date }

export async function searchOrders(db: Db, s: OrderSearch): Promise<OrderRow[]> {
  const q = new SqlBuilder().add("SELECT id, email, status, total_cents, created_at FROM orders WHERE true");

  if (s.email) q.add("AND lower(email) = lower(?)", s.email);
  if (s.statuses?.length) q.add("AND status = ANY(?::text[])", s.statuses);
  if (s.noteContains) q.add("AND internal_note LIKE ? ESCAPE '\\'", likeContains(s.noteContains));
  if (s.placedAfter) q.add("AND created_at >= ?", s.placedAfter);

  q.add(`ORDER BY ${SORTS[s.sort]}`); // structure from an allowlist, never from the request
  q.add("LIMIT ?", Math.min(Math.max(1, Math.trunc(s.limit)), 200));

  const { text, values } = q.build();
  const { rows } = await db.query<OrderRow>(text, values);
  return rows;
}
```

HTTP handler अनुरोध आकार सत्यापित करता है और फिर search बुलाता है। ध्यान दें कि समस्या से शत्रुतापूर्ण email अछूता पास किया जाता है: यह बस किसी पंक्ति से मेल नहीं खाता।

```typescript
declare const db: Db;

function parseSort(raw: string | null): keyof typeof SORTS {
  return raw !== null && Object.hasOwn(SORTS, raw) ? (raw as keyof typeof SORTS) : "newest";
}

async function handleOrderSearch(params: URLSearchParams): Promise<OrderRow[]> {
  return searchOrders(db, {
    email: params.get("email") ?? undefined,           // "' OR '1'='1" is just an odd email address
    statuses: params.getAll("status").filter((s): s is OrderStatus =>
      ["pending", "paid", "shipped", "refunded"].includes(s)),
    noteContains: params.get("note") ?? undefined,
    sort: parseSort(params.get("sort")),               // "(SELECT ...)" falls back to "newest"
    limit: Number(params.get("limit") ?? 50) || 50,
  });
}

// Produces:
// text:   SELECT ... WHERE true AND lower(email) = lower($1) AND status = ANY($2::text[])
//         ORDER BY created_at DESC, id DESC LIMIT $3
// values: ["' OR '1'='1", ["paid", "shipped"], 50]
```

दो विवरण छूटना आसान है। `= ANY($2)` एक पूरे array को एक parameter के रूप में पास करता है, जो हाथ से `IN ($2, $3, $4, ...)` बनाने से बचाता है। और `LIKE` पैटर्नों को `%` और `_` की अपनी escaping चाहिए, क्योंकि parameterization SQL व्याकरण की सुरक्षा करता है, मान के अंदर पैटर्न भाषा की नहीं। वहाँ एक wildcard injection नहीं है, लेकिन यह आश्चर्यजनक परिणाम लौटा सकता है या एक search को महँगा बना सकता है।

## कब उपयोग करें

- हर बार जब एक query में एक ऐसा मान शामिल है जो आपके कोड में एक स्थिरांक से नहीं आया: अनुरोध डेटा, file सामग्री, संदेश, और आपके अपने डेटाबेस से पढ़े मान।
- stored procedures में जो आंतरिक रूप से गतिशील SQL बनाती हैं; डेटाबेस का parameterized execution उपयोग करें (उदाहरण के लिए PL/pgSQL में `EXECUTE ... USING` या SQL Server में parameters के साथ `sp_executesql`)।
- query builders और object-relational mappers (ORMs) के साथ, जिनकी सामान्य APIs parameterize करती हैं, विशेष रूप से जब आप उनके कच्चे SQL बचाव द्वारों में उतरते हैं।
- दूसरी क्वेरी भाषाओं के लिए जो पैरामीटर देती हैं: साइफ़र, स्पार्कल, filter निर्माताओं वाली एलडैप लाइब्रेरियाँ, और templated क्वेरियों वाले खोज इंजन।

## कब उपयोग न करें

- पहचानकर्ताओं और keywords के लिए: table नाम, column नाम, sort दिशाएँ, और कुछ डेटाबेस में `LIMIT` placeholders नहीं हो सकते। एक अनुमति-सूची mapping उपयोग करें, या उन नामों के लिए driver का पहचानकर्ता-उद्धरण फ़ंक्शन जो आपके अपने configuration से आते हैं।
- जब डेटाबेस या driver एक statement प्रकार के लिए parameters का समर्थन नहीं करता (उदाहरण के लिए, कुछ DDL commands)। ऐसे statements में उपयोगकर्ता इनपुट से बचें, या इसे एक सख़्त अनुमति-सूची के विरुद्ध सत्यापित करें।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/) छोड़ने के एक कारण के रूप में। parameterization injection रोकता है; यह एक नकारात्मक मात्रा या एक 10 MB string नहीं रोकता।
- output की सुरक्षा के रूप में। parameters के ज़रिए सुरक्षित रूप से संग्रहीत डेटा फिर भी एक HTML पृष्ठ में एक script ले जा सकता है; render करते समय इसे encode करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर parameterized मान के लिए SQL injection को निर्माण से समाप्त करता है | पहचानकर्ताओं, keywords, या गतिशील संरचना को कवर नहीं करता |
| उद्धरण चिह्नों, Unicode, तिथियों, और binary डेटा को सही ढंग से संभालता है | गतिशील queries को placeholder क्रमांकन सीधा रखने के लिए एक builder चाहिए |
| बार-बार execute होने वाले statements के लिए plan caching सक्षम करता है | server-side prepared statements transaction मोड में connection poolers के साथ बुरी तरह अंतःक्रिया कर सकते हैं |
| audit करना आसान: SQL text स्थिर और grep योग्य है | सामान्य cached plans विषम डेटा के लिए कस्टम plans से धीमे हो सकते हैं |
| हर मुख्यधारा driver और ORM द्वारा समर्थित | ORMs में कच्चे SQL बचाव द्वार दुरुपयोग होने पर जोखिम फिर से लाते हैं |

केंद्रीय तनाव गतिशील queries और स्थिर संरचना के बीच है। उपयोगकर्ता लचीली search चाहते हैं, और लचीलापन run time पर SQL strings बनाने की ओर खींचता है। लचीलेपन को टुकड़ों के चुनाव में रखें, सभी कोड में लिखे, और हर उपयोगकर्ता-प्रदत्त मान को parameter सूची में रखें। जब एक आवश्यकता SQL संरचना में उपयोगकर्ता पाठ माँगती लगती है, तो उस आवश्यकता को एक अनुमति-सूची चाहिए, एक escape फ़ंक्शन नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **SQL में string जोड़ने पर प्रतिबंध लगाएँ।** static analysis नियम और code review checklists query फ़ंक्शनों को पास किए template literals या `+` को चिह्नित कर सकते हैं। TypeScript में, एक tagged template (वह शैली जो postgres.js और Slonik उपयोग करते हैं) जो हर interpolation को एक parameter में बदलता है सुरक्षित रूप को आसान रूप बनाता है।
- **अपने driver का मोड जानें।** कुछ drivers client पर escaping के साथ parameters प्रतिस्थापित करते हैं (उदाहरण के लिए, mysql2 का `query`), जबकि अन्य server-side binding उपयोग करते हैं (mysql2 का `execute`, node-postgres)। ठीक से उपयोग किए जाने पर दोनों सुरक्षित हैं; client-side प्रतिस्थापन driver के connection का वर्ण समूह जानने पर निर्भर है।
- **ORM बचाव द्वारों पर नज़र रखें।** Prisma का `$queryRaw` tagged template parameterize करता है; `$queryRawUnsafe` नहीं करता। Sequelize और TypeORM के समान जोड़े हैं। असुरक्षित रूपों को दुर्लभ और समीक्षित बनाएँ।
- **द्वितीय-क्रम injection भी injection है।** आपकी अपनी table से पढ़ा और दूसरी query में जोड़ा एक मान उतना ही ख़तरनाक है जितना एक अनुरोध से पढ़ा।
- **न्यूनतम विशेषाधिकार के साथ जोड़ें।** application के डेटाबेस account को केवल वे अधिकार दें जिनकी इसे ज़रूरत है, ताकि एक छूटी जगह tables न गिरा सके; [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) देखें।
- **शत्रुतापूर्ण मानों से परखें।** अपने test fixtures में O'Brien, उद्धरण चिह्न, semicolons, टिप्पणी चिह्नक, और wildcard वर्ण शामिल करें।

## ज्ञात उपयोग

- जेडीबीसी का `PreparedStatement`, एडीओ.नेट का `SqlParameter`, पाइथन के डीबी-एपीआई placeholders, और पीएचपी के पीडीओ prepared statements अपने-अपने प्लेटफ़ॉर्म पर मानक डेटाबेस इंटरफ़ेस हैं।
- नोड-पोस्टग्रेस क्रमांकित placeholders के साथ `query(text, values)` स्वीकार करता है; postgres.js और Slonik tagged templates उपयोग करते हैं जो interpolations को parameters में बदलते हैं।
- पोस्टग्रेएसक्यूएल का extended query protocol तार स्तर पर Parse, Bind, और Execute संदेशों को अलग करता है।
- हाइबरनेट, Entity Framework Core, Django का ORM, और ActiveRecord जैसे ORMs उनके द्वारा उत्पन्न queries को parameterize करते हैं।

## संबंधित पैटर्न

- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): एक दूसरी परत जो बकवास को अस्वीकार करती है; कभी parameters का विकल्प नहीं।
- [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/): HTML और दूसरे एकल-string outputs के लिए वही लक्ष्य जहाँ कोई अलग डेटा चैनल मौजूद नहीं।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): queries बनाने का एक उच्च-स्तरीय तरीक़ा; इसकी SQL पीढ़ी को नीचे parameterize करना चाहिए।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): queries को एक संग्रह-जैसे interface के पीछे छिपाता है, जो parameterized SQL को एक जगह रखता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): अगर एक injection निकल जाए तो क्षति सीमित करता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): parameters, सत्यापन, न्यूनतम विशेषाधिकार, और निगरानी एक साथ।
- [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/): libraries जिनकी सबसे सरल API parameterized वाली है।

## संदर्भ और आगे पढ़ने के लिए

- OWASP Cheat Sheet Series, “SQL Injection Prevention Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, “Query Parameterization Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html>
- OWASP, “A03:2021 Injection”, OWASP Top 10। <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, “CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')”। <https://cwe.mitre.org/data/definitions/89.html>
- node-postgres दस्तावेज़ीकरण, “Queries”। <https://node-postgres.com/features/queries>
- Justin Clarke और अन्य, *SQL Injection Attacks and Defense*, दूसरा संस्करण, Syngress, 2012।
- Bobby Tables, “A guide to preventing SQL injection”। <https://bobby-tables.com/>
- Wikipedia, “Prepared statement”। <https://en.wikipedia.org/wiki/Prepared_statement>
- Wikipedia, “SQL injection”। <https://en.wikipedia.org/wiki/SQL_injection>
