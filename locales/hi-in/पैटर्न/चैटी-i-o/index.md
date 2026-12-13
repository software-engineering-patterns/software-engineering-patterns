---
title: चैटी I/O
slug: चैटी-i-o
category: anti-patterns
kind: anti-pattern
summary: एक operation कई छोटे I/O अनुरोध (network calls, database queries, या file writes) करता है जहाँ कुछ बड़े काम करते, इसलिए हर अनुरोध की निश्चित लागत कुल समय पर हावी होती है।
aliases:
  - चैटी आई/ओ
  - बातूनी आई/ओ
  - बातूनी इंटरफ़ेस
  - बातूनीपन
  - Chatty I/O
  - Chatty interface
  - Chattiness
tags:
  - performance
  - distributed-systems
  - networking
  - api-design
  - cloud
related:
  - n1-क्वेरी-समस्या
  - अनावश्यक-फ़ेचिंग
  - रिमोट-फ़साड
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - बैच-रिक्वेस्ट
  - गेटवे-एग्रीगेशन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - सिंक्रोनस-i-o
---
# चैटी I/O

## सारांश

chatty I/O वह है जो तब होता है जब कोड एक दूरस्थ संसाधन को ऐसे मानता है मानो यह स्थानीय memory हो: यह एक समय में एक छोटा टुकड़ा पढ़ता या लिखता है, एक अकेले तार्किक operation को पूरा करने के लिए एक सर्विस, database, या file सिस्टम को दर्जनों या सैकड़ों calls करता है। हर call एक निश्चित overhead ले जाती है (एक network round trip, connection handling, serialization, authentication, अनुरोध parsing, disk seeks) जो अक्सर उपयोगी काम से बड़ा होता है। काम को कम, मोटे अनुरोधों में bundle करें और वही operation कई गुना तेज़ हो जाता है और दूसरी तरफ़ बहुत कम भार डालता है।

## अन्य नाम

नाम Azure Architecture Center में cloud applications के लिए Microsoft के प्रदर्शन antipatterns से आता है। लोग सर्विसों के बीच “बातूनी इंटरफ़ेस” (chatty interfaces) या “बातूनीपन” (chattiness) के बारे में भी बात करते हैं। Martin Fowler की *Patterns of Enterprise Application Architecture* डिज़ाइन की तरफ़ से वही बिंदु बनाती है: बारीक object interfaces process में अच्छी तरह और एक network पर बुरी तरह काम करते हैं। [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) सबसे प्रसिद्ध विशेष मामला है, एक database और संबंधित पंक्तियों पर एक loop तक सीमित।

## लक्षण

- **प्रति user क्रिया कई अनुरोध।** एक page load या API call दसियों या सैकड़ों बाहर जाने वाले HTTP अनुरोध या queries उत्पन्न करती है। distributed traces छोटे spans की एक लंबी सीढ़ी दिखाते हैं।
- **किसी भी अकेली call से बहुत बड़ी कुल latency।** हर call 5 से 20 ms लेती है, कोई धीमी नहीं दिखती, फिर भी operation सेकंड लेता है।
- **बारीक APIs।** सर्विसें `getName`, `getPrice`, `getStock` endpoints, या getter-शैली remote methods उजागर करती हैं, और clients उनमें से कई से एक object जोड़ते हैं।
- **प्रदर्शन जो network दूरी के साथ बदलता है।** feature एक अकेले data center में तेज़ है और धीमा है जब एक निर्भरता दूसरे region में जाती है या एक mobile client एक cellular network पर है।
- **कम payload आकारों के साथ downstream सर्विसों पर उच्च अनुरोध दरें।** rate limits और throttling trip होते हैं भले ही data मात्रा छोटी है।
- **कई छोटे writes।** logs, exports, या uploads एक समय में एक पंक्ति या एक record लिखे जाते हैं, हर एक अपनी system call, flush, या storage अनुरोध के साथ।

## कारण

- **network पर उजागर object-oriented interfaces।** property-शैली methods वाला एक remote object callers को स्वाभाविक दिखता है और छिपाता है कि हर property एक round trip है। क्लासिक [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) अच्छे कारण से “latency शून्य है” सूचीबद्ध करती हैं।
- **API में सीधे प्रतिबिंबित normalized संसाधन।** अगर एक product का data पाँच tables में रहता है, तो API पाँच endpoints उगाता है और client उन्हें एक साथ सिलता है।
- **कई छोटी सर्विसों में विघटन।** एक सिस्टम को बारीक microservices में विभाजित करना in-process method calls को network calls में बदलता है। काफ़ी आगे ले जाने पर, यह [नैनोसर्विसेज़](../नैनोसर्विसेज़/) बन जाता है।
- **स्थानीय संसाधनों के लिए लिखा फिर स्थानांतरित कोड।** एक file-आधारित cache एक cloud blob store बन जाता है, या एक embedded database एक दूरस्थ बन जाता है, और पहुँच pattern वही रहता है।
- **unbuffered writes।** कोड एक समय में एक record एक file या एक cloud blob में append करता है, या हर event को अलग से एक remote log पर लिखता है।
- **generic clients और loops।** एक साझा SDK `get(id)` प्रदान करता है लेकिन कोई `getMany(ids)` नहीं, इसलिए हर caller एक loop लिखता है।

## परिणाम

- **latency गुणा होती है।** क्रमिक calls जुड़ती हैं: 15 ms प्रत्येक पर 60 calls लगभग एक सेकंड है, किसी भी वास्तविक प्रसंस्करण से पहले। समानांतर करना latency में मदद करता है लेकिन भार में नहीं।
- **servers और networks पर भार।** हर अनुरोध प्राप्तकर्ता पर connection handling, authentication, logging, और parsing की लागत लेता है। प्रति उपयोगी byte overhead उच्च है।
- **throttling और लागत।** cloud सर्विसें अक्सर प्रति अनुरोध (प्रति storage transaction, प्रति API call) bill या throttle करती हैं, इसलिए chatty पहुँच bill बढ़ाती है और सीमाओं से टकराती है।
- **नाज़ुकता।** हर अतिरिक्त call एक timeout या क्षणिक त्रुटि का एक और मौका है। एक operation जिसे सफल होने के लिए 60 calls चाहिए उस एक की तुलना में कहीं अधिक बार विफल होता है जिसे 2 चाहिए, जो अधिक [रीट्राई](../रीट्राई/) traffic भी चलाता है।
- **उच्च-latency links पर ख़राब अनुभव।** mobile और cross-region clients सबसे अधिक पीड़ित होते हैं, क्योंकि उनके round trips सबसे लंबे हैं।

## उदाहरण

एक storefront की product page सर्विस एक “अक्सर एक साथ ख़रीदे गए” panel बनाती है। यह हर अनुशंसित SKU के लिए catalog सर्विस को call करती है, और हर SKU के लिए अलग से pricing और inventory सर्विसों से पूछती है।

```typescript
interface ProductCard {
  sku: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  inStock: boolean;
}

const CATALOG = "https://catalog.internal/api";
const PRICING = "https://pricing.internal/api";
const INVENTORY = "https://inventory.internal/api";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogether(sku: string, region: string): Promise<ProductCard[]> {
  const related = await getJson<string[]>(`${CATALOG}/products/${sku}/related`);
  const cards: ProductCard[] = [];
  for (const relatedSku of related) {
    const name = await getJson<{ value: string }>(`${CATALOG}/products/${relatedSku}/name`);
    const image = await getJson<{ url: string }>(`${CATALOG}/products/${relatedSku}/primary-image`);
    const price = await getJson<{ cents: number }>(`${PRICING}/prices/${relatedSku}?region=${region}`);
    const stock = await getJson<{ available: number }>(`${INVENTORY}/stock/${relatedSku}?region=${region}`);
    cards.push({ sku: relatedSku, name: name.value, imageUrl: image.url, priceCents: price.cents, inStock: stock.available > 0 });
  }
  return cards;
}

// Usage: 12 related products means 1 + 12 * 4 = 49 sequential HTTP calls.
// const panel = await boughtTogether("MUG-01", "us-east");
```

एक data center के अंदर प्रति call 10 ms पर, इस panel की लागत लगभग आधा सेकंड है। pricing सर्विस को दूसरे region में ले जाएँ और इसकी लागत दो सेकंड है। catalog सर्विस उसके लिए 37 अनुरोध संभालती है जो तार्किक रूप से एक read है, और 49 calls में से किसी एक का time out पूरे panel को विफल करता है।

वही आकार file और storage I/O में दिखता है। कोड जो 50,000 log records पर loop करता है और हर एक के लिए `appendFile` call करता है, या हर record को एक अलग cloud storage अनुरोध के रूप में लिखता है, प्रति batch के बजाय प्रति record एक system call या एक HTTP round trip का भुगतान करता है।

## रीफ़ैक्टर किया गया समाधान

हर अनुरोध को अधिक काम ले जाने दें। provider की तरफ़, मोटे-दाने वाले operations डिज़ाइन करें जो वह सब लौटाएँ जो एक विशिष्ट caller को चाहिए, एक [रिमोट फ़साड](../रिमोट-फ़साड/) की शैली में जो एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) लौटाता है। उपभोक्ता की तरफ़, एक समय में एक के बजाय चीज़ों के sets माँगें, और स्वतंत्र अनुरोधों को समवर्ती रूप से चलाएँ।

```typescript
interface CatalogSummary { sku: string; name: string; imageUrl: string }
interface PriceQuote { sku: string; cents: number }
interface StockLevel { sku: string; available: number }

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function boughtTogetherBatched(sku: string, region: string): Promise<ProductCard[]> {
  // The catalog returns related products with their display fields in one response.
  const related = await getJson<CatalogSummary[]>(
    `${CATALOG}/products/${sku}/related?fields=sku,name,imageUrl`,
  );
  if (related.length === 0) return [];
  const skus = related.map((p) => p.sku);

  // Two batch calls, issued in parallel because they are independent.
  const [prices, stock] = await Promise.all([
    postJson<PriceQuote[]>(`${PRICING}/prices:batchGet`, { region, skus }),
    postJson<StockLevel[]>(`${INVENTORY}/stock:batchGet`, { region, skus }),
  ]);
  const priceBySku = new Map(prices.map((p) => [p.sku, p.cents]));
  const stockBySku = new Map(stock.map((s) => [s.sku, s.available]));

  return related
    .filter((p) => priceBySku.has(p.sku)) // do not show products without a price in this region
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl,
      priceCents: priceBySku.get(p.sku)!,
      inStock: (stockBySku.get(p.sku) ?? 0) > 0,
    }));
}

// Usage: 3 HTTP calls, 2 of them concurrent, regardless of how many products are related.
// const panel = await boughtTogetherBatched("MUG-01", "us-east");
```

उनचास क्रमिक calls तीन बन जाती हैं, दो round trips के critical path के साथ। downstream सर्विसें हर एक दर्जन के बजाय एक अनुरोध parse करती हैं। `:batchGet` नामकरण कई सार्वजनिक API style guides में उपयोग की एक परिपाटी का पालन करता है; महत्वपूर्ण भाग यह है कि endpoint IDs का एक set स्वीकार करता है और इसका एक प्रलेखित अधिकतम है (मान लीजिए, प्रति call 100), इसलिए callers बड़े sets को टुकड़ों में बाँटते हैं। उन endpoints को डिज़ाइन करने के लिए [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/) देखें।

file और storage I/O के लिए, buffer करें और blocks में लिखें:

```typescript
import { createWriteStream } from "node:fs";
import { once } from "node:events";

export async function writeAuditLog(path: string, records: AsyncIterable<{ at: Date; event: string }>): Promise<void> {
  const out = createWriteStream(path, { flags: "a", highWaterMark: 1 << 20 }); // 1 MiB buffer
  for await (const r of records) {
    if (!out.write(`${r.at.toISOString()}\t${r.event}\n`)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
}
```

एक बड़े buffer वाला एक stream 50,000 छोटे writes को कुछ दर्जन बड़े वालों में बदलता है, `drain` event के ज़रिए backpressure का सम्मान करते हुए।

जब कई अलग clients को data के अलग संयोजन चाहिए, तो एक परत जोड़ें जो उनके लिए batching करे। [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) data center के अंदर से back-end सर्विसों तक फैलता है, जहाँ round trips सस्ते हैं, और एक दूर के client को एक response लौटाता है। एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) सर्विस प्रति client type वही करती है। protocol features किनारे पर मदद करते हैं: HTTP keep-alive और HTTP/2 multiplexing (RFC 9113) connection setup लागत कम करते हैं और समवर्ती अनुरोधों को एक connection साझा करने देते हैं, लेकिन वे server पर प्रति-अनुरोध प्रसंस्करण नहीं हटाते।

विपरीत ग़लती पर नज़र रखें। एक मोटा endpoint जो हमेशा हर field और हर संबंधित collection लौटाता है [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/) पैदा करके बातूनीपन ठीक करता है। batch operations को एक field चयन या [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/) विकल्प दें, और डिफ़ॉल्ट response को उस आकार का रखें जिसका अधिकांश callers उपयोग करते हैं।

## कब उपयोग करें

बारीक, बार-बार अनुरोध एक उचित चुनाव हैं जब:

- **संसाधन स्थानीय है।** एक प्रोसेस के अंदर कॉल, या उसी होस्ट पर एक इन-मेमोरी कैश को, नैनोसेकंड से माइक्रोसेकंड की लागत लेती हैं। बातूनीपन केवल वास्तविक ओवरहेड वाली सीमा के पार दुख देता है।
- **डेटा क्रमिक रूप से चाहिए और इसका अधिकांश कभी उपयोग नहीं होता।** एक इंटरैक्टिव ट्री व्यू जो एक नोड खुलने पर बच्चों को लोड करता है पूरे ट्री को पहले से लाने से बचता है।
- **स्ट्रीमिंग और रीयल-टाइम अपडेट।** एक स्थायी कनेक्शन (वेबसॉकेट, जीआरपीसी स्ट्रीम) पर छोटे संदेश भेजना कुशल है क्योंकि प्रति-संदेश ओवरहेड एक नए अनुरोध की तुलना में बहुत छोटा है।
- **पहले आइटम की विलंबता कुल समय से अधिक मायने रखती है।** प्रगतिशील रेंडरिंग जानबूझकर सबसे महत्वपूर्ण टुकड़ा पहले और बाक़ी बाद में ला सकती है।
- **राइट को एक-एक करके टिकाऊ होना चाहिए।** एक भुगतान खाता-बही जिसे हर प्रविष्टि को सुरक्षित रूप से संग्रहीत होने के बाद स्वीकार करना होगा अपनी गारंटी बदले बिना प्रविष्टियों में बैच नहीं कर सकती।

## कब उपयोग न करें

- **अर्थपूर्ण round-trip समय वाले networks के पार।** zones या regions के पार सर्विस-से-सर्विस calls, और एक mobile client तक कुछ भी, मोटी होनी चाहिए।
- **जब provider प्रति अनुरोध bill या throttle करता है।** cloud storage, managed databases, और third-party APIs कम, बड़ी calls को पुरस्कृत करते हैं।
- **collections पर loops के अंदर।** कोई भी loop जो प्रति तत्व I/O जारी करता है एक batch call के लिए उम्मीदवार है।
- **writes के लिए जिन्हें समूहीकृत किया जा सकता है।** logs, metrics, analytics events, और exports को buffer करके batches में भेजा जाना चाहिए।
- **सार्वजनिक या partner APIs बनाते समय।** बारीक सार्वजनिक APIs हर client को बातूनीपन में मजबूर करते हैं; वास्तविक उपयोग मामलों के आसपास आकार वाले संसाधन और batch operations प्रदान करें।

## संबंधित पैटर्न

- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): एक loop में संबंधित पंक्तियाँ load करने से होने वाला chatty I/O का database-विशिष्ट रूप।
- [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/): विपरीत विफलता, आपकी ज़रूरत से अधिक प्राप्त करना; अच्छे सुधार दोनों से बचते हैं।
- [रिमोट फ़साड](../रिमोट-फ़साड/) और [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): मोटे-दाने वाले remote interfaces के लिए Fowler के patterns।
- [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/): एक call में कई items के बारे में पूछने के लिए API डिज़ाइन।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) और [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): fan-out को सर्विसों के क़रीब ले जाते हैं ताकि दूर के clients एक call करें।
- [सिंक्रोनस I/O](../सिंक्रोनस-i-o/): कई calls में से हर एक पर अवरुद्ध होना बातूनीपन की लागत को बढ़ाता है।
- [नैनोसर्विसेज़](../नैनोसर्विसेज़/): अति-बारीक सर्विस सीमाएँ जो chatty संचार को अपरिहार्य बनाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Chatty I/O antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Microsoft, “Performance antipatterns for cloud applications”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। distribution रणनीतियों पर अध्याय और Remote Facade और Data Transfer Object patterns। <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Ilya Grigorik, *High Performance Browser Networking*, O'Reilly Media, 2013। latency, TCP और TLS handshakes, और round trips क्यों हावी होते हैं समझाता है। <https://hpbn.co/>
- Microsoft, “Gateway Aggregation pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly Media, 2021। सर्विसों के बीच chatty संचार और सर्विस सीमाएँ इसे कैसे प्रभावित करती हैं पर चर्चा करता है।
- M. Thomson और C. Benfield, संपादक, “HTTP/2”, RFC 9113, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9113>
- Wikipedia, “Fallacies of distributed computing”। <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
