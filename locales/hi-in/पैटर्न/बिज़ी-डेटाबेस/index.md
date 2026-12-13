---
title: बिज़ी डेटाबेस
slug: बिज़ी-डेटाबेस
category: anti-patterns
kind: anti-pattern
summary: formatting, string निर्माण, और business नियमों जैसा application प्रसंस्करण database server में धकेला जाता है, जो बाधा बन जाता है क्योंकि यह सिस्टम का scale करने में सबसे कठिन भाग है।
aliases:
  - बिज़ी डेटाबेस
  - व्यस्त डेटाबेस
  - डेटाबेस में तर्क
  - अतिभारित डेटाबेस
  - Busy Database
  - Logic in the database
  - Overloaded database
tags:
  - performance
  - databases
  - scalability
  - cloud
related:
  - अनावश्यक-फ़ेचिंग
  - n1-क्वेरी-समस्या
  - चैटी-i-o
  - बिज़ी-फ़्रंट-एंड
  - मटीरियलाइज़्ड-व्यू
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - कैश-असाइड
  - सर्विस-लेयर
---
# बिज़ी डेटाबेस

## सारांश

एक busy database वह है जो अपने CPU, memory, और I/O का एक बड़ा हिस्सा उस काम पर खर्च करता है जो data पहुँच नहीं है: आउटपुट formatting, दस्तावेज़ बनाना, stored procedures में जटिल business नियम चलाना, या ऐसे मानों की गणना करना जिन्हें application सस्ते में गणना कर सकता है। database आमतौर पर सिस्टम में सबसे महँगा और सबसे कम लोचदार घटक है, एक साझा संसाधन जिसे आप बाहर के बजाय ऊपर scale करते हैं। इसे application काम से लादने का मतलब है कि हर user उस एक स्थान पर प्रतीक्षा करता है जो आसानी से नहीं बढ़ सकता।

## अन्य नाम

नाम और प्रामाणिक विवरण Azure Architecture Center में cloud applications के लिए Microsoft के प्रदर्शन antipatterns से आते हैं। लोग इसे “डेटाबेस में तर्क” (logic in the database) या “application server के रूप में database” भी कहते हैं। यह एक database का अच्छी तरह उपयोग करने के समान नहीं है: filtering, joining, sorting, और aggregating ठीक वही हैं जिसके लिए एक database है। anti-pattern उस प्रसंस्करण के बारे में है जिसके data के बगल में होने का कोई कारण नहीं।

## लक्षण

- **मामूली data मात्रा के साथ उच्च database CPU।** database server 80 से 100 प्रतिशत CPU पर बैठता है जबकि tables छोटी हैं और queries कुछ पंक्तियों को छूती हैं।
- **महँगी queries जो कम लौटाती हैं।** CPU समय द्वारा शीर्ष queries वे हैं जो strings बनाती हैं, XML या JSON दस्तावेज़ render करती हैं, प्रति पंक्ति user-defined functions call करती हैं, या प्रक्रियात्मक loops चलाती हैं।
- **application servers ज़्यादातर निष्क्रिय।** web और API instances database पर प्रतीक्षा करते हैं जबकि उनके अपने CPUs कम उपयोग में हैं। अधिक application instances जोड़ना throughput में सुधार नहीं करता और इसे बदतर बना सकता है।
- **throughput जो पठार पर पहुँचता है।** प्रति सेकंड अनुरोध network या application सीमाओं से बहुत पहले बढ़ना बंद कर देते हैं, और latency concurrency के साथ तेज़ी से बढ़ती है।
- **presentation ज्ञान वाली stored procedures।** procedures HTML टुकड़े, localized currency strings, CSV files, या email bodies उत्पन्न करती हैं।
- **database tier बार-बार ऊपर scaled।** टीम एक से अधिक बार एक बड़े instance पर गई है, हर upgrade कुछ महीने ख़रीदता है।
- **managed databases पर throttling या DTU (database transaction unit) सीमाएँ।** cloud databases शिखरों के दौरान संसाधन-सीमा त्रुटियों या throttled अनुरोधों की रिपोर्ट करते हैं।

## कारण

- **“तर्क को data के क़रीब रखें” बहुत व्यापक रूप से लागू।** stored procedures को कभी प्रदर्शन और सुरक्षा के लिए प्रोत्साहित किया गया था, और उस सलाह को कभी-कभी सभी तर्क को कवर करने के लिए खींचा गया, presentation सहित।
- **round trips को ग़लत तरीके से कम करना।** [चैटी I/O](../चैटी-i-o/) या [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) से बचने के लिए, एक टीम पूरे workflow को एक procedure में ले जाती है, उन भागों सहित जिन्हें data की ज़रूरत नहीं।
- **database-केंद्रित टीमें और कौशल।** जब सिस्टम को सबसे अच्छा जानने वाले लोग database developers हैं, तर्क वहाँ जमा होता है जहाँ वे उत्पादक हैं।
- **सुविधाजनक built-in functions।** `FOR XML`, `FOR JSON`, `json_build_object`, `to_char`, `string_agg`, और regular-expression functions SQL में formatting लिखना आसान बनाते हैं, इसलिए यह फैलती है।
- **side effects के लिए triggers।** triggers के रूप में लागू auditing, denormalization, और notification तर्क हर write transaction के अंदर चलता है।
- **transactional database पर reporting।** बड़ी ranges scan करने वाली analytical queries latency-संवेदनशील order प्रविष्टि के साथ एक ही server साझा करती हैं।

## परिणाम

- **एक अकेली scaling बाधा।** application tiers [ऑटोस्केलिंग](../ऑटोस्केलिंग/) के साथ क्षैतिज रूप से scale होते हैं। relational databases आमतौर पर लंबवत रूप से scale होते हैं, और एक बड़ी मशीन पर जाने की एक सीमा और एक कीमत है जो क्षमता से तेज़ी से बढ़ती है।
- **सबके लिए प्रतिस्पर्धा।** एक report format करने में खर्च CPU checkout query के लिए अनुपलब्ध CPU है। लंबी procedures के दौरान पकड़े locks अन्य writers को अवरुद्ध करते हैं।
- **उच्च लागत।** database compute और licensing आमतौर पर stack में प्रति core सबसे महँगे होते हैं।
- **कठिन परीक्षण और deployment।** stored procedures में तर्क application से अलग उपकरणों के साथ versioned, परीक्षित, और deployed होता है, और इसे rollback करना अजीब है।
- **कमज़ोर observability।** application performance monitoring एक धीमी query देखता है, यह नहीं कि 600-पंक्ति procedure के अंदर कौन सा चरण धीमा है।
- **[वेंडर लॉक-इन](../वेंडर-लॉक-इन/)।** प्रक्रियात्मक SQL dialects (T-SQL, PL/pgSQL, PL/SQL) भिन्न हैं, इसलिए उनमें तर्क application को एक engine से बाँधता है।

## उदाहरण

एक invoicing सर्विस एक ग्राहक के invoices को एक formatted सूची के रूप में दिखाती है। किसी ने “एक round trip बचाने के लिए” formatting को SQL में ले जाया, इसलिए database display strings बनाता है, currency को localize करता है, और हर अनुरोध के लिए एक JSON दस्तावेज़ जोड़ता है।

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

यह query सही है और केवल एक round trip है, यही कारण है कि यह एक सुधार जैसा दिखा। लेकिन हर invoice पंक्ति एक PL/pgSQL function, कई string रूपांतरण, और `string_agg` के साथ एक correlated subquery चलाती है, और database पूरे JSON दस्तावेज़ को memory में जोड़ता है। भार में, database CPU चढ़ता है जबकि उसके सामने के Node.js instances निष्क्रिय रहते हैं। एक तिथि format बदलने के लिए एक database migration चाहिए, और एक नए locale का समर्थन करने का मतलब एक lookup table संपादित करना है जिसे केवल database टीम समझती है।

## रीफ़ैक्टर किया गया समाधान

database को वह करने दें जिसमें यह अच्छा है (selecting, joining, filtering, aggregating, sorting) और संक्षिप्त, typed पंक्तियाँ लौटाने दें। formatting, localization, और दस्तावेज़ जोड़ना application tier में करें, जिसे आप सस्ते में बाहर scale कर सकते हैं। Azure मार्गदर्शन इसे सरलता से कहता है: प्रसंस्करण को database server से अन्य application tiers में ले जाएँ, लेकिन उन operations को database में रखें जिनके लिए database optimized है।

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

(`Map.groupBy` ES2024 है; पुराने runtimes पर, एक loop के साथ map बनाएँ।)

database अब तीन indexed lookups चलाता है जो संकीर्ण पंक्तियाँ लौटाते हैं; यह कभी एक locale parse नहीं करता या एक string नहीं बनाता। formatting एक शुद्ध function है जिसे आप निश्चित तिथियों के साथ unit test कर सकते हैं, और एक locale जोड़ना एक कोड बदलाव है, एक migration नहीं। query गिनती अभी भी छोटी और स्थिर है, इसलिए आपने एक anti-pattern को [चैटी I/O](../चैटी-i-o/) से नहीं बदला।

formatting को हटाने से आगे, भार के अन्य सामान्य स्रोतों को देखें:

- **reports और dashboards:** उन्हें एक read replica, एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/), या एक अलग read model से serve करें, जैसा [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) में।
- **गर्म, शायद ही बदलने वाले reads:** सामने एक [कैश-असाइड](../कैश-असाइड/) परत रखें ताकि दोहराए reads कभी database तक न पहुँचें।
- **trigger-आधारित side effects:** उन्हें application events या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से बदलें, ताकि write transaction छोटा रहे।
- **procedures में business नियम:** उन्हें एक [सर्विस लेयर](../सर्विस-लेयर/) या domain model में ले जाएँ जहाँ उनका बाक़ी कोड के साथ परीक्षण हो सके।

पहले और बाद में मापें। सबसे अधिक कुल CPU वाली queries खोजने के लिए database के अपने उपकरणों (PostgreSQL में `EXPLAIN ANALYZE`, SQL Server में Query Store) का उपयोग करें, केवल सबसे धीमे अकेले execution नहीं, और यथार्थवादी concurrency के साथ load test करें।

## कब उपयोग करें

कुछ स्थितियों में प्रसंस्करण को database में रखना सही निर्णय है:

- **सेट-आधारित काम जो डेटा कम करता है।** एसक्यूएल में फ़िल्टरिंग, जॉइनिंग, ग्रुपिंग, और एग्रीगेटिंग पंक्तियों को एप्लिकेशन तक भेजने से सस्ता है। डेटाबेस से एक योग को बाहर ले जाना [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/) एंटी-पैटर्न है, इसका इलाज नहीं।
- **डेटा अखंडता नियम।** बाधाएँ, फ़ॉरेन की, और अद्वितीयता जाँचें डेटाबेस में होनी चाहिए, क्योंकि केवल यह उन्हें सभी लेखकों पर लागू कर सकता है।
- **थोक डेटा संचालन।** लाखों पंक्तियों को छूने वाले बड़े अपडेट या इन्सर्ट-सेलेक्ट स्टेटमेंट एप्लिकेशन के ज़रिए पंक्ति दर पंक्ति की तुलना में जगह पर कहीं तेज़ हैं।
- **कम, अनुमानित भार।** एक बड़े डेटाबेस पर कुछ दर्जन उपयोगकर्ताओं वाला एक आंतरिक टूल कभी बाधा तक नहीं पहुँचेगा; प्रक्रियाओं में तर्क समेकित करना स्वीकार्य हो सकता है अगर टीम उनमें धाराप्रवाह है।
- **सुरक्षा सीमाएँ।** कुछ संगठन ऑडिटिंग और न्यूनतम विशेषाधिकार के लिए एप्लिकेशन को केवल स्टोर्ड प्रोसीजर उजागर करते हैं। उन प्रक्रियाओं को पतला रखें।

## कब उपयोग न करें

- **formatting और presentation।** तिथियाँ, currency, localization, HTML, और दस्तावेज़ जोड़ना application या client में होना चाहिए।
- **CPU-भारी गणना।** pricing engines, scoring models, text प्रसंस्करण, और cryptography stateless application instances पर बेहतर scale होते हैं।
- **तर्क जो अक्सर बदलता है।** हर sprint बदलने वाले business नियमों को application की परीक्षण और deployment pipeline चाहिए।
- **उच्च-concurrency online transaction processing (OLTP) सिस्टम।** प्रति अनुरोध database CPU का हर millisecond सबसे कम लोचदार tier पर शिखर traffic से गुणा होता है।
- **multi-tenant साझा databases।** एक tenant की भारी procedure सबको ख़राब करती है, [नॉइज़ी नेबर](../नॉइज़ी-नेबर/) समस्या।

## संबंधित पैटर्न

- [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/): विपरीत त्रुटि; filter या aggregate करने के लिए कच्चा data application तक खींचना। busy database को इसे पैदा किए बिना ठीक करें।
- [बिज़ी फ़्रंट एंड](../बिज़ी-फ़्रंट-एंड/): एक tier ऊपर वही समस्या, जब web tier अनुरोध threads पर भारी काम करता है।
- [चैटी I/O](../चैटी-i-o/) और [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): round-trip समस्याएँ जिन्हें टीमें कभी-कभी सब कुछ एक procedure में ले जाकर हल करने का प्रयास करती हैं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): महँगे query परिणामों की पूर्व-गणना करता है ताकि हर अनुरोध पर उनकी फिर से गणना न हो।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): read workloads को write database से अलग करता है।
- [कैश-असाइड](../कैश-असाइड/): database के विरुद्ध दोहराए reads कम करता है।
- [सर्विस लेयर](../सर्विस-लेयर/): stored procedures के बाहर business operations के लिए एक घर।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Busy Database antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Microsoft, “Performance antipatterns for cloud applications”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। databases को scale करने, replication, और read workloads को अलग करने पर पृष्ठभूमि।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। चर्चा करता है कि domain तर्क कहाँ रहना चाहिए, stored procedures के समझौतों सहित। <https://martinfowler.com/books/eaa.html>
- Baron Schwartz, Peter Zaitsev, और Vadim Tkachenko, *High Performance MySQL*, तीसरा संस्करण, O'Reilly Media, 2012। query लागत, profiling, और server भार पर व्यावहारिक मार्गदर्शन।
- PostgreSQL दस्तावेज़ीकरण, “Using EXPLAIN”। <https://www.postgresql.org/docs/current/using-explain.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। production सिस्टमों में स्थिरता antipatterns, scaling प्रभाव, और क्षमता को कवर करता है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, “Stored procedure”। <https://en.wikipedia.org/wiki/Stored_procedure>
