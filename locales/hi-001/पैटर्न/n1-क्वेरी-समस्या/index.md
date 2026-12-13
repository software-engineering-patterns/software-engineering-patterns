---
title: N+1 क्वेरी समस्या
slug: n1-क्वेरी-समस्या
category: anti-patterns
kind: anti-pattern
summary: कोड एक query के साथ एक सूची load करता है और फिर संबंधित data load करने के लिए प्रति item एक और query चलाता है, इसलिए एक page जिसकी लागत एक या दो database round trips होनी चाहिए सैकड़ों की लागत लेता है।
aliases:
  - एन+1 क्वेरी समस्या
  - एन+1 सेलेक्ट
  - एन+1 समस्या
  - N+1 Query Problem
  - N+1 Selects
  - SELECT N+1
  - N+1 Problem
tags:
  - performance
  - databases
  - orm
  - data-access
related:
  - चैटी-i-o
  - अनावश्यक-फ़ेचिंग
  - लेज़ी-लोड
  - बिज़ी-डेटाबेस
  - डेटा-मैपर
  - एक्टिव-रिकॉर्ड
  - आइडेंटिटी-मैप
  - बैच-रिक्वेस्ट
---
# N+1 क्वेरी समस्या

## सारांश

N+1 query समस्या तब होती है जब आप एक query के साथ N parent records की एक सूची fetch करते हैं, फिर उन पर loop करते हैं और संबंधित data load करने के लिए हर एक के लिए एक अलग query जारी करते हैं। एक query N+1 बन जाती है, और उनमें से हर query एक पूर्ण network [round trip](https://en.wikipedia.org/wiki/Round-trip_delay) और database पर parsing और planning का भुगतान करती है। यह उन applications में सबसे सामान्य प्रदर्शन bug है जो एक [object-relational mapping](https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping) (ORM) library का उपयोग करते हैं, क्योंकि lazy loading अतिरिक्त queries को कोड में अदृश्य बनाता है।

## अन्य नाम

N+1 selects, SELECT N+1, या बस “the N+1”। कुछ लोग इसे “1+N” लिखते हैं, जो क्रम को बेहतर दर्शाता है: सूची के लिए एक query, फिर विवरणों के लिए N। यह [चैटी I/O](../चैटी-i-o/) का database-विशिष्ट और सबसे बार-बार होने वाला रूप है।

## लक्षण

- **query गिनती जो page आकार के साथ बढ़ती है।** 20 orders दिखाने वाला एक page 21 queries चलाता है; 200 orders के साथ यह 201 चलाता है। response समय दिखाई गई पंक्तियों की संख्या के साथ रैखिक रूप से बढ़ता है।
- **log में दोहराए, लगभग समान statements।** `SELECT * FROM customers WHERE id = $1` अलग parameters के साथ प्रति अनुरोध सैकड़ों बार दिखता है।
- **development में तेज़, production में धीमा।** दस पंक्तियों और sub-millisecond latency वाले स्थानीय databases लागत छिपाते हैं। production data और एक अन्य availability zone में एक database इसे उजागर करते हैं।
- **हर व्यक्तिगत query तेज़ है।** slow-query logs कुछ नहीं दिखाते, क्योंकि हर query एक millisecond लेती है। समय गिनती में है, किसी एक statement में नहीं।
- **एक कंघी जैसे आकार के application performance monitoring (APM) traces।** एक trace view एक span दिखाता है जिसके बाद छोटे, समान database spans की एक लंबी पंक्ति।
- **templates या serializers जो queries trigger करते हैं।** data पहुँच एक view render करते या JSON serialize करते समय होती है, क्योंकि `order.customer.name` जैसी एक property पहुँच lazily loaded है।

## कारण

- **डिफ़ॉल्ट रूप से lazy loading।** कई ORMs [लेज़ी लोड](../लेज़ी-लोड/) लागू करते हैं: संबंधित objects पहली पहुँच पर load होते हैं। यह सरल कोड को सरल रखता है और query को एक property getter के अंदर छिपाता है। कोड जो memory पर एक loop जैसा दिखता है network पर एक loop है।
- **एक-समय-में-एक-object सोच।** relational databases sets पर सबसे अच्छा काम करते हैं। कोड जो एक समय में एक object संसाधित करता है, [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) का एक लक्षण, एक set operation को एक loop में बदल देता है।
- **परतदार कोड जो data पहुँच छिपाता है।** एक repository method `findCustomer(id)` अकेले पूरी तरह उचित है। तीन परत ऊपर एक loop के अंदर से call किया जाए, तो यह N queries बन जाता है, और call site पर कोई इसे नहीं देखता।
- **GraphQL और nested serializers।** प्रति field एक resolver स्वाभाविक रूप से प्रति order एक बार `order.customer` resolve करता है जब तक कुछ calls को batch न करे।
- **छोटा परीक्षण data।** fixture में पाँच पंक्तियों के साथ, समस्या की लागत पाँच milliseconds है और कोई ध्यान नहीं देता।
- **समय के साथ जोड़े features।** एक सूची page ने पहले order numbers दिखाए। बाद में किसी ने ग्राहक नाम जोड़ा, फिर item गिनती, फिर shipping स्थिति; हर जोड़ एक नई property पहुँच और प्रति पंक्ति एक नई query थी।

## परिणाम

- **N के अनुपात में latency।** 1 ms network round trip और 0.5 ms query समय के साथ, 200 पंक्तियाँ किसी भी वास्तविक काम से पहले लगभग 300 ms शुद्ध overhead की लागत लेती हैं।
- **database भार।** हर query एक connection, parsing, planning, और locking काम खपत करती है। प्रति अनुरोध सैकड़ों छोटी queries एक database को संतृप्त कर सकती हैं जो कुछ बड़ी queries आसानी से संभालता, और एक [कनेक्शन पूल](../कनेक्शन-पूल/) को समाप्त कर सकती हैं।
- **अप्रत्याशित प्रदर्शन।** response समय इस पर निर्भर करता है कि एक user के पास संयोग से कितनी पंक्तियाँ हैं। 2,000 orders वाला ग्राहक time out होता है जबकि बाक़ी सब ठीक हैं।
- **छिपी लागत वृद्धि।** जैसे features page में संबंध जोड़ते हैं, N+1 2N+1 या 3N+1 बन जाता है।
- **भ्रामक निदान।** क्योंकि कोई अकेली query धीमी नहीं, टीमें indexes या caches जोड़ती हैं जो मदद नहीं करते, या database server को दोष देती हैं।

## उदाहरण

एक order इतिहास endpoint ग्राहक नाम और line items की संख्या के साथ हाल के orders लौटाता है। कोड एक PostgreSQL client पर एक छोटी data-access परत का उपयोग करता है।

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

interface OrderRow { id: string; customer_id: string; placed_at: Date; total_cents: number }
interface CustomerRow { id: string; name: string }

export interface OrderSummary {
  id: string;
  placedAt: Date;
  totalCents: number;
  customerName: string;
  itemCount: number;
}

export class OrderHistory {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    // 1 query
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );

    const result: OrderSummary[] = [];
    for (const order of orders) {
      // +N queries
      const [customer] = await this.db.query<CustomerRow>(
        "SELECT id, name FROM customers WHERE id = $1",
        [order.customer_id],
      );
      // +N more queries
      const [{ count }] = await this.db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM order_items WHERE order_id = $1",
        [order.id],
      );
      result.push({
        id: order.id,
        placedAt: order.placed_at,
        totalCents: order.total_cents,
        customerName: customer?.name ?? "(deleted customer)",
        itemCount: count,
      });
    }
    return result;
  }
}

// Usage: 100 orders means 201 sequential round trips.
// const summaries = await new OrderHistory(db).recent(100);
```

एक ORM के साथ वही समस्या छोटी और देखने में कठिन है। `orders.map(o => ({ name: o.customer.name, items: o.items.length }))` शुद्ध गणना जैसा दिखता है, लेकिन अगर वे संबंध lazy हैं तो हर `o.customer` और `o.items` पहुँच एक query fire करती है।

loop body को `Promise.all` में लपेटना इसे ठीक नहीं करेगा। queries समवर्ती रूप से चलेंगी, इसलिए latency गिरती है, लेकिन database अभी भी 2N+1 statements parse और execute करता है, और एक अनुरोध से 200 समवर्ती queries बाक़ी सबके लिए connection pool को भूखा रख सकती हैं।

## रीफ़ैक्टर किया गया समाधान

database से पूरा set एक साथ माँगें। तीन मानक आकार हैं, और कौन सा फ़िट होता है यह data पर निर्भर करता है।

**एक query में join और aggregate करें** जब आपको संबंधित tables से columns का एक निश्चित, छोटा set चाहिए:

```typescript
export class OrderHistoryJoined {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const rows = await this.db.query<{
      id: string; placed_at: Date; total_cents: number; customer_name: string | null; item_count: number;
    }>(
      `SELECT o.id, o.placed_at, o.total_cents, c.name AS customer_name,
              (SELECT count(*)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
        ORDER BY o.placed_at DESC
        LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({
      id: r.id,
      placedAt: r.placed_at,
      totalCents: r.total_cents,
      customerName: r.customer_name ?? "(deleted customer)",
      itemCount: r.item_count,
    }));
  }
}
```

**key द्वारा batch load करें** (“1 + 1” दृष्टिकोण) जब संबंधित data चौड़ा, पुन: उपयोग किया, या एक अलग store से आता है। parents load करें, अलग foreign keys इकट्ठा करें, और एक `IN` या `= ANY` query के साथ सभी संबंधित पंक्तियाँ fetch करें:

```typescript
export class OrderHistoryBatched {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );
    if (orders.length === 0) return [];

    const customerIds = [...new Set(orders.map((o) => o.customer_id))];
    const orderIds = orders.map((o) => o.id);

    const [customers, counts] = await Promise.all([
      this.db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [customerIds]),
      this.db.query<{ order_id: string; count: number }>(
        "SELECT order_id, count(*)::int AS count FROM order_items WHERE order_id = ANY($1) GROUP BY order_id",
        [orderIds],
      ),
    ]);

    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const countByOrder = new Map(counts.map((c) => [c.order_id, c.count]));

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.placed_at,
      totalCents: o.total_cents,
      customerName: nameById.get(o.customer_id) ?? "(deleted customer)",
      itemCount: countByOrder.get(o.id) ?? 0,
    }));
  }
}
```

तीन queries, N की परवाह किए बिना। `?? 0` पर ध्यान दें: बिना items वाले orders एक `GROUP BY` परिणाम में नहीं दिखते, एक विवरण जिसे चूकना आसान है।

**call site पर स्वचालित रूप से batch करें** जब loop उस कोड में फैला है जिसे आप फिर से संरचित नहीं कर सकते, जैसे GraphQL resolvers। एक छोटा loader उसी tick में अनुरोधित keys इकट्ठा करता है और एक query जारी करता है, Facebook की DataLoader library द्वारा लोकप्रिय दृष्टिकोण:

```typescript
export class BatchLoader<K, V> {
  private pending = new Map<K, Array<(v: V | undefined) => void>>();
  private scheduled = false;

  constructor(private readonly loadMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve) => {
      const waiters = this.pending.get(key) ?? [];
      waiters.push(resolve);
      this.pending.set(key, waiters);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => void this.flush());
      }
    });
  }

  private async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    this.scheduled = false;
    const values = await this.loadMany([...batch.keys()]);
    for (const [key, waiters] of batch) waiters.forEach((resolve) => resolve(values.get(key)));
  }
}

// Usage, one loader per request so results are not shared across users:
// const customers = new BatchLoader<string, CustomerRow>(async (ids) =>
//   new Map((await db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]))
//     .map((c) => [c.id, c])));
// await Promise.all(orders.map((o) => customers.load(o.customer_id)));  // one query
```

एक production loader को हर प्रतीक्षक तक त्रुटि प्रसार और एक अधिकतम batch आकार भी चाहिए; इस रेखाचित्र के बजाय एक अनुरक्षित library का उपयोग करें।

ORMs में, सुधार आमतौर पर एक-शब्द का बदलाव है जो library को eager load करने को कहता है: Rails Active Record में `includes` या `preload`, Entity Framework Core में `Include`, Django में `select_related` और `prefetch_related`, Hibernate में `JOIN FETCH` या entity graphs, और Prisma में `include`। ये या तो एक join या ऊपर दिखाई गई batched `IN` query उत्पन्न करते हैं।

**इसे ठीक रहने दें।** एक परीक्षण जोड़ें जो एक सूची endpoint के लिए, मान लीजिए, 50 पंक्तियों के साथ queries गिनता है और एक छोटा स्थिरांक assert करता है। Rails के लिए Bullet gem जैसे उपकरण और कुछ ORMs में strict-loading modes एक त्रुटि उठाते हैं जब एक lazy association एक loop में load होता है।

## कब उपयोग करें

कुछ संकीर्ण मामले हैं जहाँ प्रति-item queries एक उचित चुनाव हैं:

- **N छोटा और सीमित है।** एक उपयोगकर्ता की प्रोफ़ाइल पर तीन पते तीन प्राथमिक-कुंजी लुकअप के साथ लोड करना एक बैच क्वेरी से सरल है, और लगभग कुछ भी लागत नहीं लेता।
- **अधिकांश आइटम को संबंध की ज़रूरत नहीं।** अगर आप 100 ऑर्डर दिखाते हैं लेकिन केवल उस एक के लिए विवरण खोलते हैं जिस पर एक उपयोगकर्ता क्लिक करता है, तो माँग पर विवरण लेज़ी लोड करना सही समझौता है।
- **एक कैश लुकअप को सोख लेता है।** एक इन-प्रोसेस [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) या उच्च हिट दर वाले एक [कैश-असाइड](../कैश-असाइड/) कैश के विरुद्ध प्रति-आइटम रीड माइक्रोसेकंड की लागत ले सकते हैं। इस पर निर्भर होने से पहले वास्तविक ट्रैफ़िक के अंतर्गत हिट दर जाँचें।
- **विलंबता नगण्य है और कोड एक-बार का है।** एसक्यूलाइट जैसे एक एम्बेडेड डेटाबेस के विरुद्ध एक रात्रि स्क्रिप्ट, जहाँ एक “क्वेरी” एक फ़ंक्शन कॉल है, नेटवर्क राउंड ट्रिप का भुगतान नहीं करती।

## कब उपयोग न करें

- **कोई भी सूची या report जिसकी लंबाई user data पर निर्भर है।** अगर N बढ़ सकता है, तो लागत इसके साथ बढ़ती है।
- **latency लक्ष्यों वाले अनुरोध पथ।** interactive pages और APIs में प्रति अनुरोध queries की एक सीमित संख्या होनी चाहिए।
- **जब database दूरस्थ है।** हर network hop प्रति-query लागत को गुणा करता है; एक अन्य zone में cloud databases इसे बदतर बनाते हैं।
- **GraphQL resolvers या serializers के अंदर।** nested resolution डिफ़ॉल्ट रूप से N+1 उत्पन्न करता है; वहाँ शुरू से batch करें।
- **जब सुधार एक join होगा जो बहुत अधिक लौटाता है।** तब एक चौड़े join के बजाय batched `IN` रूप का उपयोग करें, ताकि आप N+1 और [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/) दोनों से बचें।

## संबंधित पैटर्न

- [चैटी I/O](../चैटी-i-o/): कई छोटे I/O अनुरोधों का सामान्य anti-pattern; N+1 इसका सबसे सामान्य database रूप है।
- [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/): विपरीत ग़लती; अति-उत्सुक joins जो N+1 से बचने के लिए पूरे object graphs fetch करते हैं यहाँ उतर सकते हैं।
- [लेज़ी लोड](../लेज़ी-लोड/): वह ORM pattern जिसका डिफ़ॉल्ट व्यवहार आमतौर पर N+1 पैदा करता है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): लगातार बड़े SQL के साथ N+1 ठीक करना set operations के लिए ठीक है, लेकिन presentation काम को database में धकेलना एक अलग समस्या है।
- [डेटा मैपर](../डेटा-मैपर/) और [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): ORM शैलियाँ जहाँ eager-loading विकल्प रहते हैं।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): काम की एक इकाई के भीतर एक ही पंक्ति को दो बार load करने से बचता है, जो N+1 को नरम करता है लेकिन हटाता नहीं।
- [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/): key द्वारा queries batch करने का API-स्तरीय समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022। सामान्य SQL ग़लतियों और sets के आसपास queries को फिर से संरचित करने का एक catalog। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Ruby on Rails Guides, “Active Record Query Interface”, associations को eager load करने और N+1 queries समस्या पर खंड। <https://guides.rubyonrails.org/active_record_querying.html>
- Microsoft, Entity Framework Core दस्तावेज़ीकरण में “Load related data”, eager, explicit, और lazy loading को कवर करता है। <https://learn.microsoft.com/en-us/ef/core/querying/related-data/>
- Django दस्तावेज़ीकरण, “QuerySet API reference”, `select_related` और `prefetch_related`। <https://docs.djangoproject.com/en/stable/ref/models/querysets/#prefetch-related>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Lazy Load को परिभाषित करता है और object graphs load करने की लागत पर चर्चा करता है। <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Markus Winand, “Nested Loops Join and the N+1 Problem”, *Use The Index, Luke!*। <https://use-the-index-luke.com/sql/join/nested-loops-join-n1-problem>
- GraphQL DataLoader, GraphQL servers के लिए संदर्भ batching और caching library। <https://github.com/graphql/dataloader>
- Vlad Mihalcea, *High-Performance Java Persistence*, 2016। JPA और Hibernate में fetching रणनीतियों और N+1 पहचान का विस्तृत कवरेज।
- Microsoft, “Chatty I/O antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
