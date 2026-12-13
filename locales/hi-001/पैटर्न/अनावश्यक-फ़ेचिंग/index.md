---
title: अनावश्यक फ़ेचिंग
slug: अनावश्यक-फ़ेचिंग
category: anti-patterns
kind: anti-pattern
summary: एक operation अपनी ज़रूरत से अधिक data प्राप्त करता है, जैसे हर column, हर पंक्ति, या एक पूरा object graph, और फिर application कोड में इसका अधिकांश त्याग देता है।
aliases:
  - एक्स्ट्रेनियस फ़ेचिंग
  - अनावश्यक प्राप्ति
  - ओवरफ़ेचिंग
  - सेलेक्ट स्टार
  - Extraneous Fetching
  - Overfetching
  - SELECT star
tags:
  - performance
  - databases
  - api-design
  - cloud
related:
  - n1-क्वेरी-समस्या
  - चैटी-i-o
  - बिज़ी-डेटाबेस
  - पेजिनेशन
  - पार्शियल-रिस्पॉन्स
  - लेज़ी-लोड
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - मटीरियलाइज़्ड-व्यू
---
# अनावश्यक फ़ेचिंग

## सारांश

extraneous fetching वह data प्राप्त करना है जिसका एक operation उपयोग नहीं करता। कोड हर column select करता है जब उसे दो चाहिए, हर पंक्ति load करता है और memory में filter करता है, एक योग की गणना के लिए एक पूरी table खींचता है, या एक API call करता है जो पूर्ण objects लौटाता है जब screen एक नाम और एक कीमत दिखाती है। हर अप्रयुक्त byte को फिर भी disk से पढ़ना, memory में रखना, serialize करना, network पर भेजना, और parse करना होता है। छोटे पैमाने पर यह अदृश्य है; जैसे data बढ़ता है यह सबसे सामान्य कारणों में से एक बन जाता है कि एक सिस्टम धीमा होता है और अधिक लागत लेता है।

## अन्य नाम

नाम Azure Architecture Center में cloud applications के लिए Microsoft के प्रदर्शन antipatterns से आता है। API चर्चाओं में, विशेष रूप से [GraphQL](https://en.wikipedia.org/wiki/GraphQL) के आसपास, उसी समस्या को ओवरफ़ेचिंग (overfetching) कहा जाता है। SQL हलकों में लोग सामान्य अपराधी के रूप में `SELECT *` की ओर इशारा करते हैं। यह [चैटी I/O](../चैटी-i-o/) का दर्पण प्रतिबिंब है: chatty कोड बहुत अधिक छोटे अनुरोध करता है, extraneous fetching बहुत बड़े अनुरोध करता है।

## लक्षण

- **छोटी screens के लिए बड़े responses।** 20 product नाम दिखाने वाला एक सूची page megabytes JSON स्थानांतरित करता है।
- **हर जगह `SELECT *` और पूरी-entity loads।** queries सभी columns लौटाती हैं, बड़े text, JSON, या binary columns सहित जिन्हें caller कभी नहीं पढ़ता।
- **application कोड में filtering, sorting, या aggregation।** application पंक्तियाँ fetch करता है और फिर उन पर `.filter`, `.sort`, `.slice`, या `.reduce` call करता है, वह काम जो database एक index के साथ कर सकता था।
- **application tier पर memory spikes।** processes एक अनुरोध के लिए दसियों हज़ार objects रखते हैं जो कुछ ही लौटाता है, और garbage collection विराम बढ़ते हैं।
- **उपयोगी परिणामों के सापेक्ष उच्च database I/O।** query आँकड़े endpoint के उत्सर्जन से कहीं अधिक पंक्तियाँ पढ़ी और लौटाई दिखाते हैं। covering indexes का उपयोग नहीं हो सकता क्योंकि हर column अनुरोधित है।
- **network egress लागतें।** cloud bills database और application tiers के बीच या clients तक बड़ा data स्थानांतरण दिखाते हैं।
- **सीमाओं के बिना endpoints।** सूची APIs हर record लौटाते हैं, और response समय table के आकार के साथ बढ़ता है।

## कारण

- **पूरे objects की सुविधा।** ORMs और repositories पूर्ण entities load करना आसान बनाते हैं, और `findAll()` डिफ़ॉल्ट रूप से सब कुछ लौटाता है।
- **एक सामान्य-उद्देश्य endpoint का पुन: उपयोग।** एक `GET /products` admin screen, storefront, और mobile app की सेवा करता है, इसलिए यह उन सबकी ज़रूरतों का संघ लौटाता है।
- **आदत से ग़लत tier में तर्क।** application भाषा में सहज developers SQL लिखने के बजाय वहाँ filter और aggregate करते हैं।
- **[बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) का डर।** “तर्क को database से बाहर रखें” कहे जाने पर टीमें `WHERE`, `GROUP BY`, और `SUM` जैसे set-आधारित काम को application में ले जाती हैं, जो उस सलाह की ग़लत व्याख्या है।
- **N+1 के लिए एक व्यापक सुधार के रूप में eager loading।** हर association के लिए eager loading चालू करना उन object graphs को load करके [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) ठीक करता है जिन्हें page नहीं दिखाता।
- **अज्ञात भविष्य की ज़रूरतें।** “सब कुछ लौटाएँ; client को बाद में इसकी ज़रूरत हो सकती है” लचीला लगता है लेकिन हर अनुरोध को काल्पनिक उपयोग के लिए भुगतान करवाता है।
- **छोटा development data।** 100 पंक्तियों के साथ, `findAll().filter(...)` तत्काल है।

## परिणाम

- **data बढ़ने पर धीमे responses।** समय data पढ़ने, स्थानांतरित करने, deserialize करने, और त्यागने में बिताया जाता है। response समय परिणाम आकार के बजाय table आकार का अनुसरण करता है।
- **हर tier पर बर्बाद संसाधन।** database I/O और buffer cache, network bandwidth, application memory, और serialization के लिए CPU सभी उसके साथ scale होते हैं जो fetch किया गया, उसके साथ नहीं जो उपयोग किया गया।
- **खोए database optimizations।** application में filtering index उपयोग को रोकती है, और सभी columns select करना index-only scans को रोकता है।
- **उच्च लागत।** cloud databases, networks, और serverless functions I/O, स्थानांतरित data, memory, या अवधि द्वारा bill किए जाते हैं।
- **data उजागर होने का जोखिम।** clients को पूरे objects लौटाना उन fields को लीक कर सकता है जिन्हें client को नहीं देखना चाहिए, जैसे आंतरिक नोट्स, लागत मूल्य, या व्यक्तिगत data, भले ही user interface उन्हें छिपाए।
- **नाज़ुक अनुबंध।** clients उन fields पर निर्भर होने लगते हैं जो संयोग से लौटाए गए, बाद में schema बदलना कठिन बनाते हुए।

## उदाहरण

एक merchandising dashboard पिछले 30 दिनों में एक श्रेणी में सबसे अधिक बिकने वाले products, और उस श्रेणी के लिए कुल राजस्व दिखाता है। सर्विस एक repository का उपयोग करती है जो पूर्ण entities लौटाती है।

```typescript
interface Product {
  id: string;
  name: string;
  category: string;
  description: string;      // long marketing text
  specificationsJson: string; // often tens of kilobytes
  costCents: number;        // confidential
  priceCents: number;
}

interface Sale { id: string; productId: string; quantity: number; amountCents: number; soldAt: Date }

interface Repository<T> { findAll(): Promise<T[]> }

export interface TopSeller { productId: string; name: string; revenueCents: number }

export class MerchandisingService {
  constructor(private readonly products: Repository<Product>, private readonly sales: Repository<Sale>) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const allProducts = await this.products.findAll(); // every column of every product
    const inCategory = allProducts.filter((p) => p.category === category);
    const ids = new Set(inCategory.map((p) => p.id));

    const allSales = await this.sales.findAll(); // every sale ever recorded
    const recent = allSales.filter((s) => ids.has(s.productId) && s.soldAt >= since);

    const revenue = new Map<string, number>();
    for (const s of recent) revenue.set(s.productId, (revenue.get(s.productId) ?? 0) + s.amountCents);

    const top = inCategory
      .map((p) => ({ productId: p.id, name: p.name, revenueCents: revenue.get(p.id) ?? 0 }))
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 10);
    const total = [...revenue.values()].reduce((a, b) => a + b, 0);
    return { total, top };
  }
}
```

दस नाम और एक संख्या दिखाने के लिए, यह कोड हर product को उसके विवरणों और specification blobs के साथ, और store खुलने के बाद से हर बिक्री पढ़ता है। 50,000 products और 2 करोड़ बिक्रियों के साथ, अनुरोध database और application के बीच gigabytes ले जाता है, उन्हें memory में रखता है, और फिर लगभग सब फेंक देता है। `soldAt` index और `category` index का कभी उपयोग नहीं होता।

## रीफ़ैक्टर किया गया समाधान

database से ठीक वही परिणाम माँगें जो आपको चाहिए। केवल आवश्यक columns select करने के लिए एक projection का उपयोग करें, filters को `WHERE` clauses में धकेलें ताकि indexes काम करें, `GROUP BY`, `ORDER BY`, और `LIMIT` के साथ aggregate और rank करें, और caller के लिए आकार वाला एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) लौटाएँ।

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class MerchandisingQueries {
  constructor(private readonly db: Db) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const [top, [totals]] = await Promise.all([
      this.db.query<{ product_id: string; name: string; revenue_cents: number }>(
        `SELECT p.id AS product_id, p.name, sum(s.amount_cents)::bigint AS revenue_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2
          GROUP BY p.id, p.name
          ORDER BY revenue_cents DESC
          LIMIT 10`,
        [category, since],
      ),
      this.db.query<{ total_cents: number | null }>(
        `SELECT sum(s.amount_cents)::bigint AS total_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2`,
        [category, since],
      ),
    ]);

    return {
      total: Number(totals?.total_cents ?? 0),
      top: top.map((r) => ({ productId: r.product_id, name: r.name, revenueCents: Number(r.revenue_cents) })),
    };
  }
}

// Usage:
// const report = await new MerchandisingQueries(db).categoryReport("kitchen");
// report.top.length <= 10; only id, name, and a sum crossed the network.
```

(PostgreSQL drivers अक्सर परिशुद्धता हानि से बचने के लिए `bigint` को एक string के रूप में लौटाते हैं, इसलिए `Number(...)` रूपांतरण; यहाँ राशियाँ एक JavaScript number में सुरक्षित रूप से फ़िट होती हैं।)

दो queries अब तीन columns की अधिकतम ग्यारह पंक्तियाँ लौटाती हैं। `sales (sold_at, product_id)` पर एक index या एक composite index जिसमें `amount_cents` शामिल है database को केवल प्रासंगिक range पढ़ने देता है। एक व्यवहार अंतर: मूल ने शून्य बिक्री वाले products सूचीबद्ध किए जब एक श्रेणी में दस से कम विक्रेता थे; `JOIN` संस्करण उन्हें छोड़ देता है। तय करें कि आप कौन सा चाहते हैं और इसका परीक्षण करें, क्योंकि इस तरह के refactors अक्सर किनारे के मामले बदलते हैं।

अगर report अक्सर अनुरोधित होती है और कुछ मिनटों की बासीपन सहन करती है, तो इसे एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) या एक निर्धारित rollup table के साथ पूर्व-गणना करें, ताकि aggregation भी प्रति अनुरोध दोहराया न जाए।

वही सोच API सीमा पर लागू करें:

- **केवल वही लौटाएँ जो client को चाहिए।** field चयन प्रदान करें, जैसा [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/), JSON:API sparse fieldsets, या GraphQL queries में, और एक संकीर्ण डिफ़ॉल्ट set करें।
- **collections को हमेशा सीमित करें।** एक अधिकतम page आकार के साथ [पेजिनेशन](../पेजिनेशन/) का उपयोग करें; कभी एक असीमित सूची न लौटाएँ।
- **जब एक आकार सबके लिए फ़िट न हो तो उद्देश्य-निर्मित endpoints का उपयोग करें।** एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) सर्विस mobile app को admin screen को fields खोने के लिए मजबूर किए बिना एक संक्षिप्त आकार पाने देती है।
- **बड़े fields को lazily load करें।** बड़े text और binary columns को डिफ़ॉल्ट projections से बाहर रखें, और उन्हें केवल विवरण views पर fetch करें; [लेज़ी लोड](../लेज़ी-लोड/) यहाँ उचित है जब तक इसका उपयोग एक loop में न हो।

अति-सुधार न करने में सावधान रहें। filtering और aggregation को database में धकेलना सही है; formatting और भारी business प्रसंस्करण को वहाँ धकेलना इसे [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) में बदल देता है। और एक चौड़ी query को कई संकीर्ण वालों में विभाजित करना [चैटी I/O](../चैटी-i-o/) बना सकता है। लक्ष्य एक उचित आकार का अनुरोध है, सबसे छोटे संभव नहीं।

extraneous fetching खोजने के लिए, पढ़े गए bytes या पंक्तियों की लौटाए गए bytes या पंक्तियों से तुलना करें। database आँकड़े (जाँची पंक्तियाँ बनाम भेजी पंक्तियाँ), application performance monitoring payload आकार, और प्रति endpoint memory आवंटन profiles अच्छे शुरुआती बिंदु हैं। code review नियम जो अनुरोध पथों में `SELECT *` और `findAll()` को चिह्नित करते हैं कई मामलों को जल्दी पकड़ते हैं।

## कब उपयोग करें

एक operation को अभी जितना चाहिए उससे अधिक fetch करना स्वीकार्य है जब:

- **अतिरिक्त डेटा जल्द उपयोग होगा और इसे बाद में लाना अधिक लागत लेता है।** सूची आइटम के साथ एक उत्पाद का पूरा विवरण लोड करना एक दूसरी राउंड ट्रिप से सस्ता हो सकता है जब उपयोगकर्ता आमतौर पर विवरण खोलते हैं, विशेष रूप से उच्च-विलंबता मोबाइल लिंक पर।
- **डेटा छोटा और सीमित है।** 40 पंक्तियों की एक कॉन्फ़िगरेशन तालिका पूरी लोड की जा सकती है और मेमोरी में कैश की जा सकती है; इसे कोड में फ़िल्टर करना बार-बार क्वेरी से सरल और तेज़ है।
- **आप एक कैश भर रहे हैं।** एक [कैश-असाइड](../कैश-असाइड/) या [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) जानबूझकर पूरी एंटिटी संग्रहीत कर सकता है ताकि कई अलग कॉलर एक प्रति से सेवा पा सकें।
- **ऑफ़लाइन-प्रथम क्लाइंट।** एक फ़ील्ड ऐप जिसे बिना कनेक्शन के काम करना होगा जब तक कर सकता है एक पूरा कार्य सेट सिंक करता है।
- **खोजपूर्ण विश्लेषण।** एक नोटबुक या एक-बार की स्क्रिप्ट में, उन्हें देखने के लिए पूरी पंक्तियों का एक नमूना खींचना डेटा सीखने का एक उचित तरीका है।

## कब उपयोग न करें

- **अनुरोध पथ जो users की सेवा करते हैं।** हर interactive endpoint को केवल वही fetch करना चाहिए जो यह लौटाता है।
- **बड़ी या बढ़ती tables।** कुछ भी जो हज़ारों पंक्तियों तक पहुँच सकता है database में filter, paginate, और aggregate किया जाना चाहिए।
- **बड़े columns वाली चौड़ी पंक्तियाँ।** text, JSON, और binary columns को कभी डिफ़ॉल्ट रूप से साथ नहीं चलना चाहिए।
- **सार्वजनिक APIs और अविश्वसनीय clients।** पूरे objects लौटाना संवेदनशील fields उजागर करने और आकस्मिक अनुबंधों को जमाने का जोखिम उठाता है।
- **metered environments।** serverless functions, cloud databases, और cross-region links ठीक उस बर्बादी के लिए bill करते हैं जो यह anti-pattern बनाता है।

## संबंधित पैटर्न

- [चैटी I/O](../चैटी-i-o/): बहुत अधिक छोटे अनुरोधों की विपरीत समस्या; अच्छे डिज़ाइन दोनों से बचते हैं।
- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): N+1 ठीक करने के लिए व्यापक eager loading extraneous fetching में एक सामान्य मार्ग है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): प्रतिभार; set-आधारित filtering और aggregation को database में धकेलें, लेकिन presentation या भारी प्रसंस्करण नहीं।
- [पेजिनेशन](../पेजिनेशन/): प्रति अनुरोध लौटाए items की संख्या सीमित करता है।
- [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/): clients को उनके द्वारा प्राप्त fields चुनने देता है।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): पूरी entities उजागर करने के बजाय एक विशिष्ट caller के लिए परिणामों को आकार देता है।
- [लेज़ी लोड](../लेज़ी-लोड/): महँगे fields को उनकी ज़रूरत तक टालता है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): aggregated परिणामों की पूर्व-गणना करता है ताकि हर अनुरोध केवल उत्तर पढ़े।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Extraneous Fetching antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Microsoft, “Performance antipatterns for cloud applications”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Markus Winand, *SQL Performance Explained*, स्व-प्रकाशित, 2012। indexing, index-only scans, और कम columns और पंक्तियाँ select करना क्यों मायने रखता है को कवर करता है। <https://sql-performance-explained.com/>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022। implicit columns और `SELECT *` की समस्याओं पर चर्चा शामिल है। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Data Transfer Object और Lazy Load। <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- JSON:API विनिर्देश, “Sparse Fieldsets”। <https://jsonapi.org/format/#fetching-sparse-fieldsets>
- GraphQL Foundation, “Learn GraphQL”। <https://graphql.org/learn/>
- Microsoft, “Web API design best practices”, Azure Architecture Center, filtering, pagination, और partial responses पर। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
