---
title: पॉलीग्लॉट पर्सिस्टेंस
slug: पॉलीग्लॉट-पर्सिस्टेंस
category: data
kind: pattern
summary: एक सिस्टम के भीतर अलग प्रकार के डेटा के लिए अलग डेटा भंडारण तकनीकें उपयोग करें, हर भंडार को इस आधार पर चुनते हुए कि उसका डेटा कैसे लिखा, पढ़ा, और संगत रखा जाता है।
aliases:
  - पॉलीग्लॉट पर्सिस्टेंस
  - बहुभाषी स्थायित्व
  - बहु-भंडार स्थायित्व
  - Polyglot Persistence
  - Multi-store persistence
tags:
  - data-storage
  - nosql
  - architecture
  - microservices
related:
  - डेटाबेस-पर-सर्विस
  - साझा-डेटाबेस
  - चेंज-डेटा-कैप्चर
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - डीनॉर्मलाइज़ेशन
  - गोल्डन-हैमर
  - सागा
---
# पॉलीग्लॉट पर्सिस्टेंस

## सारांश

polyglot persistence का मतलब है सब कुछ एक डेटाबेस में ज़बरदस्ती डालने के बजाय प्रति प्रकार के डेटा भंडारण तकनीक चुनना। ऑर्डर एक relational डेटाबेस में, product documents एक document भंडार में, carts एक key-value भंडार में, और खोज एक search engine में रह सकते हैं, हर एक इसलिए चुना गया क्योंकि वह उस डेटा के उपयोग के तरीक़े में फ़िट होता है। लागत वास्तविक है: चलाने के लिए अधिक तकनीकें, और भंडारों में संगति जो कोई अकेला transaction आपको नहीं दे सकता।

## अन्य नाम

बहु-भंडार स्थायित्व (multi-store persistence)। नाम “polyglot programming” की गूँज है, एक application में कई भाषाएँ उपयोग करने के लिए नील फ़ोर्ड का शब्द, और मार्टिन फ़ाउलर स्कॉट लेबरनाइट को “polyglot persistence” उपयोग करने वाला पहला व्यक्ति मानते हैं।

## उद्देश्य

डेटा के हर समूह को एक ऐसे भंडार से मिलाएँ जिसका डेटा मॉडल, query क्षमताएँ, संगति गारंटियाँ, और scaling व्यवहार उसके अनुकूल हों, हर workload को एक सामान्य-उद्देश्य डेटाबेस के इर्द-गिर्द मोड़ने के बजाय, जबकि भंडारों को पार करने वाले डेटा के लिए एक स्पष्ट स्वामी और समन्वयन पथ रखते हुए।

## समस्या

एक ऑनलाइन retailer सब कुछ एक relational डेटाबेस पर चलाता है। वर्षों तक वह सही निर्णय था। फिर workload एक साथ कई दिशाओं में बढ़ा।

product catalog में 400 श्रेणियों में 20 लाख products हैं, और हर श्रेणी के अपने गुण हैं: televisions के लिए screen आकार, चादरों के लिए thread count, power tools के लिए voltage। टीम इसे एक entity-attribute-value table के साथ मॉडल करती है, और हर product पृष्ठ अब दर्जनों पंक्तियों से एक product जोड़ता है। मुक्त-पाठ खोज `LIKE '%term%'` queries चलाती है जो indexes उपयोग नहीं कर सकतीं और प्रासंगिकता द्वारा परिणाम rank नहीं कर सकतीं, इसलिए टीम एक search engine में एक रात्रि export जोड़ती है, और ग्राहक खोज परिणामों में कल के मूल्य देखते हैं। shopping carts हर click पर लिखे जाते हैं और एक सप्ताह बाद समाप्त होते हैं, और वे primary डेटाबेस पर write traffic का 60 प्रतिशत हैं जबकि उसमें सबसे कम मूल्यवान डेटा हैं। recommendations (“इसे ख़रीदने वाले ग्राहकों ने यह भी ख़रीदा”) को बहु-hop traversals चाहिए जो ऐसे recursive SQL में बदल जाते हैं जिसे कोई छूना नहीं चाहता।

इनमें से कोई भी सामान्य रूप से relational डेटाबेस की विफलता नहीं है। वे इस बात के संकेत हैं कि एक भंडार से एक ही समय में एक document भंडार, एक search engine, एक cache, और एक [graph database](https://en.wikipedia.org/wiki/Graph_database) होने को कहा जा रहा है, और यह चारों में औसत है जबकि वे ऑर्डर और भुगतान जिन्हें वास्तव में relational transactions चाहिए क्षमता के लिए उनसे प्रतिस्पर्धा करते हैं।

## संदर्भ और प्रभावी कारक

- **डेटा के अलग आकार हैं।** तालिकाबद्ध तथ्य, परिवर्तनशील documents, key-value blobs, ranking के लिए पाठ, और संबंधों के ग्राफ़ हर एक के लिए डिज़ाइन किए भंडार हैं।
- **access पैटर्न भिन्न हैं।** point lookups, मुक्त-पाठ प्रासंगिकता, समय पर range scans, और graph traversals अलग indexes और engines को प्राथमिकता देते हैं।
- **संगति ज़रूरतें भिन्न हैं।** भुगतानों को परमाणु transactions चाहिए; carts और recommendations [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) सहन करते हैं।
- **scaling ज़रूरतें भिन्न हैं।** carts को सस्ता क्षैतिज write scaling चाहिए; ऑर्डर्स को scale से अधिक मज़बूत गारंटियाँ चाहिए।
- **हर अतिरिक्त भंडार परिचालन लागत रखता है।** backups, upgrades, निगरानी, सुरक्षा, on-call ज्ञान, और licenses गुणा होते हैं।
- **cross-store संगति कठिन है।** कोई transaction एक relational डेटाबेस और एक search engine दोनों में नहीं फैलता।

## समाधान

डेटा को उसके उपयोग के अनुसार विभाजित करें, प्रति विभाजन एक भंडार चुनें, और हर तथ्य के लिए एक भंडार को सत्य का स्रोत बनाएँ। उसी डेटा की ज़रूरत वाले दूसरे भंडार उसे एक भरोसेमंद, asynchronous प्रसार पथ के ज़रिए प्राप्त करते हैं और उन्हें व्युत्पन्न, फिर से बनाने योग्य प्रतियों के रूप में माना जाता है।

प्रतिभागी हैं:

- **Systems of record**: वे भंडार जो हर प्रकार के डेटा के स्वामी हैं। एक तथ्य का ठीक एक स्वामी है।
- **व्युत्पन्न भंडार**: वे भंडार जो कहीं और स्वामित्व वाले डेटा के projections रखते हैं, जैसे catalog से बना एक search index।
- **प्रसार पथ**: वह तंत्र जो systems of record से व्युत्पन्न भंडारों तक बदलाव ले जाता है, आमतौर पर एक log या queue को भरता एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/)।
- **डेटा access परत**: application में repositories या ports जो हर भंडार के API को domain-उन्मुख इंटरफ़ेस के पीछे छिपाते हैं।

retailer में, यह ऐसा दिख सकता है: एक relational डेटाबेस में ऑर्डर और भुगतान (system of record, transactions के साथ); एक document भंडार में product catalog (product सामग्री के लिए system of record); catalog और मूल्यों से व्युत्पन्न search index; समाप्ति के साथ एक key-value भंडार में carts; और recommendations के लिए ऑर्डर इतिहास से व्युत्पन्न एक graph भंडार।

पैटर्न को उसके पड़ोसियों से अलग रखें। [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) स्वामित्व के बारे में है: हर सर्विस का एक निजी डेटाबेस है। यह polyglot persistence की अनुमति देता है, लेकिन हर सर्विस फिर भी एक ही प्रकार का डेटाबेस उपयोग कर सकती है। polyglot persistence प्रति workload तकनीक चुनाव के बारे में है, और यह एक अकेले application के अंदर भी लागू होता है। विपरीत ध्रुव [साझा डेटाबेस](../साझा-डेटाबेस/) है, जहाँ हर component एक schema उपयोग करता है, और उसका anti-pattern चचेरा भाई [गोल्डन हैमर](../गोल्डन-हैमर/) है, सब कुछ के लिए एक परिचित भंडार उपयोग करना क्योंकि वह परिचित है।

## संरचना

```mermaid
flowchart LR
    APP[Shop application]
    APP -->|orders, payments| RDB[(Relational DB: system of record)]
    APP -->|product content| DOC[(Document store: system of record)]
    APP -->|carts with expiry| KV[(Key-value store)]
    APP -->|search queries| SE[(Search engine: derived)]
    RDB -->|outbox / CDC| LOG[[Change log]]
    DOC -->|change stream| LOG
    LOG --> IDX[Indexer]
    IDX --> SE
    LOG --> GB[Graph builder]
    GB --> G[(Graph store: derived)]
```

application हर तथ्य को उसके system of record में लिखता है। बदलाव एक log के ज़रिए indexers तक बहते हैं जो व्युत्पन्न भंडार बनाए रखते हैं। reads उस भंडार पर जाते हैं जो उस प्रश्न का सबसे अच्छा उत्तर देता है। अगर एक व्युत्पन्न भंडार खो जाए या दूषित हो जाए, तो आप उसे systems of record से फिर से चलाकर फिर से बनाते हैं।

## उदाहरण

application संकीर्ण, domain-आकार ports पर निर्भर करता है, प्रति भंडार एक। use cases कभी एक driver नहीं देखते।

```typescript
// Ports: one per store, shaped by the domain, not by the database.
export interface CartStore {
  get(cartId: string): Promise<Cart | undefined>;
  save(cart: Cart, ttlSeconds: number): Promise<void>;
  delete(cartId: string): Promise<void>;
}

export interface CatalogDocuments {
  getMany(productIds: readonly string[]): Promise<Map<string, ProductDocument>>;
}

export interface ProductSearchIndex {
  search(query: string, filters: Record<string, string>, limit: number): Promise<string[]>; // ranked product IDs
  upsert(doc: SearchDocument): Promise<void>;
  remove(productId: string): Promise<void>;
}

export interface OrderDatabase {
  transaction<T>(work: (tx: OrderTx) => Promise<T>): Promise<T>;
}

export interface OrderTx {
  currentPrices(skus: readonly string[]): Promise<Map<string, number>>;
  insertOrder(order: NewOrder): Promise<string>;
  appendOutbox(event: OutboxEvent): Promise<void>;
}

export interface Cart { cartId: string; customerId: string; lines: { sku: string; quantity: number }[] }
export interface ProductDocument { productId: string; title: string; attributes: Record<string, string>; imageUrls: string[] }
export interface SearchDocument { productId: string; title: string; attributes: Record<string, string>; priceCents: number }
export interface NewOrder { customerId: string; lines: { sku: string; quantity: number; unitPriceCents: number }[] }
export interface OutboxEvent { type: string; aggregateId: string; payload: unknown }
```

एक ऑर्डर देना key-value भंडार से cart पढ़ता है, फिर relational डेटाबेस में वह काम करता है जिसे transactions चाहिए, एक outbox record सहित ताकि दूसरे भंडार बराबरी पर आ सकें।

```typescript
export class CheckoutService {
  constructor(
    private readonly carts: CartStore,
    private readonly orders: OrderDatabase,
  ) {}

  async placeOrder(cartId: string): Promise<string> {
    const cart = await this.carts.get(cartId);
    if (!cart || cart.lines.length === 0) throw new Error("Cart is empty or expired");

    const orderId = await this.orders.transaction(async (tx) => {
      const prices = await tx.currentPrices(cart.lines.map((l) => l.sku));
      const lines = cart.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new Error(`SKU ${l.sku} is no longer sold`);
        return { ...l, unitPriceCents };
      });
      const id = await tx.insertOrder({ customerId: cart.customerId, lines });
      await tx.appendOutbox({ type: "OrderPlaced", aggregateId: id, payload: { customerId: cart.customerId, lines } });
      return id;
    });

    // The order is committed. Losing the cart delete is harmless: it expires on its own.
    await this.carts.delete(cartId).catch(() => undefined);
    return orderId;
  }
}
```

खोज queries ranking के लिए search engine पर जाती हैं, फिर document भंडार से पूरी product सामग्री hydrate करती हैं, जो सामग्री के लिए सत्य का स्रोत है।

```typescript
export class ProductSearchService {
  constructor(
    private readonly index: ProductSearchIndex,
    private readonly catalog: CatalogDocuments,
  ) {}

  async search(query: string, filters: Record<string, string>) {
    const ids = await this.index.search(query, filters, 24);
    const docs = await this.catalog.getMany(ids);
    // Keep the search engine's ranking; drop hits whose product was deleted since indexing.
    return ids.flatMap((id) => {
      const doc = docs.get(id);
      return doc ? [doc] : [];
    });
  }
}

// Indexer: consumes catalog and price changes and keeps the derived search index current.
export async function onCatalogChange(
  index: ProductSearchIndex,
  change: { productId: string; deleted: boolean; doc?: ProductDocument; priceCents?: number },
): Promise<void> {
  if (change.deleted || !change.doc || change.priceCents === undefined) {
    await index.remove(change.productId);
    return;
  }
  await index.upsert({
    productId: change.productId,
    title: change.doc.title,
    attributes: change.doc.attributes,
    priceCents: change.priceCents,
  });
}
```

हर भंडार वह करता है जिसमें वह अच्छा है। relational डेटाबेस उस transaction को संभालता है जिसे परमाणु होना चाहिए। key-value भंडार अंतर्निहित समाप्ति के साथ cart मंथन सोखता है। search engine rank करता है। document भंडार लचीली product सामग्री रखता है। outbox और indexer search index को सत्य के एक दूसरे स्रोत के बजाय एक व्युत्पन्न, फिर से बनाने योग्य प्रति बनाते हैं।

## कब उपयोग करें

- आपके डेटा के अलग हिस्सों के स्पष्ट रूप से अलग आकार या access पैटर्न हैं, और एक भंडार उनमें से कुछ को ख़राब परोस रहा है।
- एक workload को ऐसी क्षमता चाहिए जो आपके मुख्य डेटाबेस में नहीं या ख़राब है: मुक्त-पाठ प्रासंगिकता, graph traversal, time-series संपीड़न, समाप्ति के साथ बहुत उच्च write throughput।
- आप हर तथ्य के लिए एक अकेले system of record का नाम दे सकते हैं और व्युत्पन्न भंडारों तक भरोसेमंद प्रसार बना सकते हैं।
- आपकी टीम, या एक managed सर्विस प्रदाता, अतिरिक्त भंडारों को सक्षमता से चला सकता है, backups और upgrades सहित।
- सेवाएँ पहले से अपने डेटा की स्वामी हैं (उदाहरण के लिए [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) के तहत), इसलिए हर एक स्वतंत्र रूप से अपना भंडार चुन सकती है।

## कब उपयोग न करें

- आपका वर्तमान डेटाबेस उचित tuning के साथ workload संभालता है। आधुनिक relational डेटाबेस JSON columns, मुक्त-पाठ खोज, और extensions भी देते हैं जो पर्याप्त हो सकते हैं।
- टीम छोटी है और कई डेटा तकनीकें चलाने, सुरक्षित करने, और निगरानी करने की क्षमता नहीं रखती।
- डेटा को उन चीज़ों में मज़बूत संगति चाहिए जो अलग भंडार बन जाएँगे। इसे बाँटना आपको [सागा](../सागा/)-शैली क्षतिपूर्ति में धकेलता है जहाँ पहले एक transaction पर्याप्त था।
- आप एक विशिष्ट access पैटर्न के बिना जिसमें वर्तमान भंडार विफल हो, फ़ैशन या resume के आधार पर भंडार चुन रहे हैं।
- एक [multi-model database](https://en.wikipedia.org/wiki/Multi-model_database) या एक अकेला managed platform एक परिचालन पदचिह्न के साथ ज़रूरी मॉडल कवर करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर workload को उसके मॉडल और access पैटर्न के अनुकूल एक भंडार मिलता है | सीखने, चलाने, सुरक्षित करने, backup करने, और भुगतान करने के लिए अधिक तकनीकें |
| गर्म, कम-मूल्य डेटा (carts, sessions) महत्वपूर्ण transactions से प्रतिस्पर्धा करना बंद करता है | भंडारों में कोई परमाणु transactions नहीं; संगति eventual बनती है |
| भंडार स्वतंत्र रूप से scale कर सकते हैं | समन्वयन pipelines नए, विफलता-प्रवण components हैं |
| विशेष क्षमताएँ (प्रासंगिकता ranking, traversal) व्यावहारिक बनती हैं | डेटा दोहराया जाता है, इसलिए आपको तय और लागू करना होगा कि कौन सी प्रति जीतती है |
| व्युत्पन्न भंडार स्रोत को छुए बिना फिर से बनाए या बदले जा सकते हैं | debugging अलग tools और query भाषाओं के साथ कई सिस्टमों में फैलती है |

केंद्रीय तनाव फ़िट और परिचालन सरलता के बीच है। हर नया भंडार एक workload को बेहतर और पूरे सिस्टम को चलाने और तर्क करने में कठिन बनाता है। भंडार एक बार में एक जोड़ें, हर एक एक ठोस समस्या के लिए जिसे आपने मापा है, और दो नियमों पर ज़ोर दें: हर तथ्य का एक system of record है, और हर व्युत्पन्न भंडार स्रोतों से फिर से बनाया जा सकता है। उन नियमों के साथ, polyglot persistence एक जान-बूझकर बनाई architecture है। उनके बिना, यह डेटाबेस का एक समूह बन जाता है जो धीरे-धीरे असहमत होते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दोहरे writes से बचें।** उसी request से relational डेटाबेस और फिर search engine में लिखना उन्हें तब असंगत छोड़ता है जब भी दूसरा write विफल होता है। इसके बजाय एक outbox या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) उपयोग करें।
- **व्युत्पन्न भंडारों को फिर से बनाने योग्य बनाएँ।** एक दस्तावेज़ित, टेस्ट किया backfill job रखें जो स्रोत से reindex करता है; आपको mapping बदलावों और घटनाओं के बाद इसकी ज़रूरत होगी।
- **उपभोक्ताओं को idempotent बनाएँ।** प्रसार फिर से वितरित करेगा; version जाँचों के साथ ID द्वारा keyed upserts उसे संभालते हैं।
- **बासीपन को ईमानदारी से उजागर करें।** अगर खोज परिणाम catalog से सेकंडों पीछे हो सकते हैं, तो मूल्य दिखाने से पहले सत्य के स्रोत से hydrate करें, जैसा उदाहरण product सामग्री के साथ करता है।
- **भंडारों को ports के पीछे छिपाएँ।** domain-आकार इंटरफ़ेस use cases को पठनीय रखते हैं और बाद में एक भंडार बदलना संभव बनाते हैं।
- **परिचालन मानकीकृत करें।** जहाँ कर सकें managed सेवाएँ उपयोग करें, और भंडारों में backups, metrics, और alerting संगत रखें।
- **[वेंडर लॉक-इन](../वेंडर-लॉक-इन/) पर नज़र रखें**, विशेष रूप से मालिकाना managed भंडारों के साथ जिनकी query भाषाओं और सुविधाओं का कहीं और कोई समतुल्य नहीं।

## ज्ञात उपयोग

- मार्टिन फ़ाउलर की 2011 की bliki प्रविष्टि एक काल्पनिक retailer के web application का रेखाचित्र देती है जो sessions, shopping carts, product catalog, वित्तीय डेटा, और recommendations को अलग प्रकार के भंडारों में फैलाता है, पाठकों को विशिष्ट तकनीक चुनावों को सिफ़ारिशों के रूप में न लेने की चेतावनी देते हुए।
- कई ई-कॉमर्स और media सिस्टम एक प्राथमिक transactional डेटाबेस को खोज के लिए Elasticsearch या OpenSearch के साथ जोड़ते हैं, बदलाव इवेंट्स से भरा हुआ।
- माइक्रोसॉफ़्ट का डेटा मॉडलों पर Azure Architecture Center मार्गदर्शन workload द्वारा relational, key-value, document, graph, time-series, और search भंडारों में से चुनने का वर्णन करता है।
- माइक्रोसर्विस architectures जो [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) का अनुसरण करती हैं अक्सर polyglot बन जाती हैं, क्योंकि हर सर्विस फ़िट होने वाला भंडार चुनती है।

## संबंधित पैटर्न

- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): हर सर्विस को एक निजी भंडार देता है; अक्सर polyglot persistence की संगठनात्मक पूर्व शर्त।
- [साझा डेटाबेस](../साझा-डेटाबेस/): विपरीत चुनाव, सभी components के लिए एक schema।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): एक system of record से व्युत्पन्न भंडारों तक बदलाव stream करता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): एक स्थानीय transaction के साथ बदलावों को भरोसेमंद रूप से प्रकाशित करता है।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): अलग read मॉडल, अक्सर write मॉडल से अलग भंडारों में होस्ट।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): व्युत्पन्न भंडार आमतौर पर अपनी queries के लिए आकार दी denormalized प्रतियाँ रखते हैं।
- [सागा](../सागा/): उन व्यावसायिक transactions का समन्वय करता है जो अब एक साझा transaction के बिना भंडारों में फैले हैं।
- [गोल्डन हैमर](../गोल्डन-हैमर/): हर समस्या के लिए एक परिचित उपकरण, या एक डेटाबेस, उपयोग करने का anti-pattern।

## संदर्भ और आगे पढ़ने के लिए

- Pramod J. Sadalage और Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012। <https://martinfowler.com/books/nosql.html>
- Martin Fowler, “PolyglotPersistence”, martinfowler.com, 2011। <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 12 विशेष भंडारों में डेटा निकालने पर चर्चा करता है। <https://dataintensive.net/>
- Chris Richardson, “Pattern: Database per service”, microservices.io। <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018।
- Microsoft, “Understand data models”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/data-guide/technology-choices/understand-data-store-models>
- Martin Kleppmann, “Turning the database inside-out with Apache Samza”, Confluent blog, 2015। <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Wikipedia, “Polyglot persistence”। <https://en.wikipedia.org/wiki/Polyglot_persistence>
