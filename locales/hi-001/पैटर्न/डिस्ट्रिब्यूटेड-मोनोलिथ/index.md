---
title: डिस्ट्रिब्यूटेड मोनोलिथ
slug: डिस्ट्रिब्यूटेड-मोनोलिथ
category: anti-patterns
kind: anti-pattern
summary: अलग से deploy की गई सर्विसों में विभाजित एक सिस्टम जो अभी भी इतना कसकर coupled है कि उन्हें एक साथ बदलना, परीक्षण करना, और release करना होता है।
aliases:
  - वितरित मोनोलिथ
  - डिस्ट्रिब्यूटेड मोनोलिथ
  - माइक्रोलिथ
  - Distributed Monolith
  - Microlith
tags:
  - microservices
  - distributed-systems
  - coupling
  - architecture
  - deployment
related:
  - माइक्रोसर्विस-आर्किटेक्चर
  - मॉड्यूलर-मोनोलिथ
  - साझा-डेटाबेस
  - डेटाबेस-पर-सर्विस
  - नैनोसर्विसेज़
  - बाउंडेड-कॉन्टेक्स्ट
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# डिस्ट्रिब्यूटेड मोनोलिथ

## सारांश

एक distributed monolith एक सिस्टम है जिसमें microservices की deployment topology और एक monolith का coupling है। कई सर्विसें हैं, हर एक अपनी repository और container में, लेकिन एक सामान्य feature अभी भी उनमें से पाँच को छूती है, वे एक database या एक domain-model library साझा करती हैं, वे लंबी श्रृंखलाओं में एक-दूसरे को synchronously call करती हैं, और उन्हें एक समन्वित क्रम में deploy करना होता है। आप एक distributed सिस्टम की हर लागत (network विफलताएँ, latency, आंशिक outages, परिचालन overhead) चुकाते हैं और मुख्य लाभ में से कुछ नहीं पाते, जो एक भाग को स्वतंत्र रूप से बदलना और release करना है।

## अन्य नाम

माइक्रोलिथ (Microlith, अनौपचारिक)। Sam Newman *Monolith to Microservices* और *Building Microservices* में distributed monolith पर विस्तार से चर्चा करते हैं, इसे कई सर्विसों के एक सिस्टम के रूप में वर्णित करते हुए जहाँ पूरे सिस्टम को एक साथ deploy करना होता है। microservices.io पर Chris Richardson की pattern भाषा Database per Service और Saga जैसे patterns के ज़रिए उसी समस्या को संबोधित करती है। यह [नैनोसर्विसेज़](../नैनोसर्विसेज़/) से अलग है, जो बहुत छोटी सर्विसों के बारे में है; एक distributed monolith में किसी भी आकार की सर्विसें हो सकती हैं, और यह coupling द्वारा परिभाषित है, granularity द्वारा नहीं।

## लक्षण

- **lockstep releases।** एक “release train” कई सर्विसों को एक साथ deploy करती है, अक्सर एक runbook में लिखे एक विशिष्ट क्रम में। एक सर्विस को अकेले deploy करना जोखिम भरा या वर्जित माना जाता है।
- **features कई सर्विसों को पार करती हैं।** checkout page में एक field जोड़ने के लिए web app, order सर्विस, pricing सर्विस, और साझा models library में pull requests चाहिए।
- **एक साझा database।** कई सर्विसें एक ही tables पढ़ती और लिखती हैं। एक schema migration को हर स्वामी की सहमति चाहिए। यह [साझा डेटाबेस](../साझा-डेटाबेस/) एकीकरण शैली है, वहाँ उपयोग की गई जहाँ [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) इरादा था।
- **एक साझा domain library।** `Order`, `Customer`, और `Product` classes के साथ एक `@company/models` package जिसे हर सर्विस import करती है। इसे bump करना हर सर्विस को rebuild और redeploy करने पर मजबूर करता है।
- **लंबी synchronous call श्रृंखलाएँ।** एक अकेला user अनुरोध क्रम में छह सर्विसों से फैलता है। अगर कोई एक धीमा या बंद है, तो अनुरोध विफल होता है। उपलब्धता गुणा होती है: हर एक 99.9% पर छह सर्विसें श्रृंखला के लिए अधिकतम लगभग 99.4% देती हैं।
- **द्वार के रूप में end-to-end परीक्षण environments।** कुछ भी ship नहीं होता जब तक पूरा एकीकरण environment, हर सर्विस सही version पर, एक लंबा test suite पास न करे।
- **बातूनी interfaces।** सर्विसें एक-दूसरे से एक समय में एक call में अलग-अलग fields माँगती हैं, एक संकेत कि एक अकेली सुसंगत अवधारणा एक सर्विस सीमा के पार विभाजित की गई। [चैटी I/O](../चैटी-i-o/) देखें।
- **outages फैलते हैं।** एक सर्विस का विफल होना अधिकांश सिस्टम को गिरा देता है, क्योंकि सब कुछ synchronously इस पर निर्भर है।

## कारण

- **तकनीकी परत द्वारा विभाजन।** “data सर्विस”, “business logic सर्विस”, और “API सर्विस” नामक सर्विसें हर feature को क्षैतिज slices में काटती हैं, इसलिए हर feature उन सभी को छूती है।
- **क्षमता के बजाय entity द्वारा विभाजन।** एक `customer-service`, `product-service`, और `order-service` जिनमें से हर एक एक table का स्वामी है और CRUD (create, read, update, delete) endpoints उजागर करता है। हर व्यावसायिक प्रक्रिया को उन सभी की ज़रूरत है। सीमाओं को [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) और व्यावसायिक क्षमताओं का पालन करना चाहिए।
- **बहुत जल्दी विघटन।** टीमें domain समझने से पहले microservices से शुरू करती हैं, फिर पता लगाती हैं कि सीमाएँ ग़लत हैं जब उन्हें हिलाने की लागत सबसे अधिक है। Fowler का “MonolithFirst” इसी कारण से एक monolith से शुरू करने के पक्ष में तर्क देता है।
- **database रखना।** कोड विभाजित है लेकिन data नहीं, क्योंकि schema को सुलझाना सबसे कठिन भाग है। सर्विसें tables के ज़रिए coupled रहती हैं।
- **दोहराव से बचने के लिए कोड साझा करना।** domain types की एक साझा library अच्छी engineering लगती है, लेकिन यह हर सर्विस को एक release ताल से जोड़ती है। सर्विसों के पार, कुछ दोहराव साझा coupling से सस्ता है।
- **डिफ़ॉल्ट रूप से synchronous एकीकरण।** remote calls ऐसे लिखे गए मानो वे local function calls हों, [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) को अनदेखा करते हुए।
- **संगठन संरचना।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) के अनुसार, अगर एक टीम सभी सर्विसों की स्वामी है, या टीमें परत द्वारा संगठित हैं, तो सर्विसें उसे प्रतिबिंबित करेंगी और उलझी रहेंगी।

## परिणाम

- **उस monolith से बदतर जिसे इसने बदला।** एक monolith memory में functions call करता है और एक transaction का उपयोग कर सकता है। एक distributed monolith वही calls network पर करता है, serialization, timeouts, retries, और बिना साझा transaction के साथ, और फिर भी सब कुछ एक साथ release करता है।
- **धीमी delivery।** समन्वित releases, cross-team pull requests, और एकीकरण environments हर बदलाव में lead time जोड़ते हैं। छोटे बदलावों को स्वतंत्र रूप से deploy करने की क्षमता, उन कारकों में से एक जिन्हें Forsgren, Humble, और Kim उच्च delivery प्रदर्शन से जोड़ते हैं, चली गई।
- **कम उपलब्धता।** हर synchronous hop एक विफलता बिंदु जोड़ता है। [टाइमआउट](../टाइमआउट/), [रीट्राई](../रीट्राई/), और [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के सावधान उपयोग के बिना, एक धीमी निर्भरता सब कुछ रोक देती है।
- **data संगति समस्याएँ।** सर्विसों में फैले व्यावसायिक transactions को [सागा](../सागा/) या क्षतिपूरक तर्क चाहिए, लेकिन एक distributed monolith में टीमें अक्सर distributed transactions पर लौटती हैं या आंशिक विफलता को अनदेखा करती हैं।
- **उच्च परिचालन लागत।** कई deployables, pipelines, dashboards, और on-call rotations, एक ऐसे सिस्टम के लिए जो एक इकाई के रूप में व्यवहार करता है।
- **उलटना कठिन।** सर्विसों को वापस merge करना राजनीतिक और तकनीकी रूप से कठिन है, इसलिए architecture बना रहता है।

## उदाहरण

एक online grocery ने अपने monolith को entity द्वारा सर्विसों में विभाजित किया। यहाँ order सर्विस का checkout handler है। सभी सर्विसें एक साझा package से types import करती हैं और एक-दूसरे को synchronously call करती हैं।

```typescript
// Shared across every service, versioned together: "@grocer/models"
export interface Product { id: string; name: string; priceCents: number; taxCategory: "food" | "alcohol" | "general" }
export interface Customer { id: string; tier: "standard" | "plus"; region: string; creditHold: boolean }

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function checkout(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
  const customer = await getJson<Customer>(`http://customer-service/customers/${customerId}`);
  if (customer.creditHold) throw new Error("Customer on credit hold");

  let total = 0;
  for (const line of lines) {
    // One call per line, then another per line for tax.
    const product = await getJson<Product>(`http://product-service/products/${line.productId}`);
    const stock = await getJson<{ available: number }>(`http://inventory-service/stock/${line.productId}`);
    if (stock.available < line.qty) throw new Error(`Out of stock: ${product.name}`);
    const tax = await getJson<{ cents: number }>(
      `http://tax-service/tax?category=${product.taxCategory}&region=${customer.region}&amount=${product.priceCents * line.qty}`,
    );
    total += product.priceCents * line.qty + tax.cents;
  }

  // Inventory reservation, payment, and order creation: three services, no shared transaction.
  const res = await fetch("http://inventory-service/reservations", { method: "POST", body: JSON.stringify(lines) });
  if (!res.ok) throw new Error("Reservation failed");
  const payment = await fetch("http://payment-service/charges", { method: "POST", body: JSON.stringify({ customerId, total }) });
  if (!payment.ok) throw new Error("Payment failed"); // reservation is now orphaned
  const order = await getJson<{ orderId: string }>(`http://order-db-service/orders?customer=${customerId}&total=${total}`);
  return { orderId: order.orderId, totalCents: total };
}
```

coupling गिनें। एक दस-पंक्ति cart तीस से अधिक क्रमिक network calls करता है। अगर tax सर्विस धीमी है, checkout धीमा है; अगर यह बंद है, checkout बंद है। `"tobacco"` जैसा एक `taxCategory` मान जोड़ने का मतलब `@grocer/models` बदलना है, फिर इसे import करने वाली हर सर्विस को rebuild और redeploy करना, सही क्रम में, क्योंकि पुरानी सर्विसें नया मान अस्वीकार करेंगी। एक भुगतान विफलता stock को आरक्षित छोड़ देती है बिना किसी के इसे मुक्त करने के लिए। और order सर्विस का पाँच अन्य सर्विसें चलाए बिना परीक्षण नहीं हो सकता। हर सर्विस की अपनी repository और pipeline है, फिर भी सिस्टम केवल पूरे के रूप में बदला जा सकता है।

## रीफ़ैक्टर किया गया समाधान

लक्ष्य स्वतंत्र deploy योग्यता है: किसी एक सर्विस को दूसरों के साथ समन्वय किए बिना बदला और release किया जा सकता है। वहाँ पहुँचने का आमतौर पर मतलब कुछ सीमाओं को फिर से खींचना और सर्विसें कैसे एकीकृत होती हैं इसे बदलना है, infrastructure जोड़ना नहीं।

1. **व्यावसायिक क्षमताओं के आसपास सीमाएँ खींचें**, entities या परतों के नहीं। checkout (एक cart का मूल्य निर्धारण, भुगतान लेना, एक order बनाना) एक क्षमता है। tax नियम और product कीमतें data हैं जिनकी checkout को ज़रूरत है; उन्हें live calls होने की ज़रूरत नहीं।
2. **हर सर्विस को अपना data दें**, [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) का पालन करते हुए। अन्य सर्विसें APIs या events के ज़रिए data पाती हैं, कभी साझा tables के ज़रिए नहीं।
3. **events के साथ संदर्भ data की प्रतिकृति बनाएँ।** हर कीमत के लिए product-service से पूछने के बजाय, order सर्विस `ProductPriceChanged` events से अपडेट की गई एक local, read-only प्रति रखती है ([इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/))।
4. **किसी भी चीज़ के लिए asynchronous एकीकरण को प्राथमिकता दें जिसे तत्काल उत्तर की ज़रूरत नहीं**, और बहु-चरण व्यावसायिक transactions को एक [सागा](../सागा/) के साथ समन्वित करें, एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए events को विश्वसनीय रूप से प्रकाशित करते हुए।
5. **साझा model library को versioned अनुबंधों से बदलें।** हर सर्विस अपने API और events के आकार की स्वामी है। उपभोक्ता केवल वह parse करते हैं जो उन्हें चाहिए, एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) के रूप में, और [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) एक end-to-end environment के बिना संगतता का परीक्षण करते हैं।

```typescript
// order-service/src/catalog-projection.ts
// Local copy of the product data checkout needs, kept fresh from events.
interface PriceEntry { priceCents: number; taxRateBasisPoints: number; version: number }

// The order service's own reading of the event; unknown fields are ignored.
type ProductPriceChanged = {
  type: "ProductPriceChanged";
  productId: string;
  priceCents: number;
  taxRateBasisPoints: number;
  version: number;
};

export class CatalogProjection {
  private readonly prices = new Map<string, PriceEntry>();

  apply(event: ProductPriceChanged): void {
    const current = this.prices.get(event.productId);
    if (current && current.version >= event.version) return; // idempotent and order-tolerant
    this.prices.set(event.productId, { priceCents: event.priceCents, taxRateBasisPoints: event.taxRateBasisPoints, version: event.version });
  }

  priceOf(productId: string): PriceEntry | undefined {
    return this.prices.get(productId);
  }
}

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }
interface OrderPlaced { type: "OrderPlaced"; orderId: string; customerId: string; lines: CartLine[]; totalCents: number }
interface OrderStore {
  // Saves the order and the outgoing event in one local transaction (transactional outbox).
  saveWithEvent(order: { id: string; customerId: string; lines: CartLine[]; totalCents: number; status: "pending" }, event: OrderPlaced): Promise<void>;
}

export class Checkout {
  constructor(private readonly catalog: CatalogProjection, private readonly store: OrderStore) {}

  async place(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
    let total = 0;
    for (const line of lines) {
      const price = this.catalog.priceOf(line.productId);
      if (!price) throw new Error(`Unknown product ${line.productId}`);
      const net = price.priceCents * line.qty;
      total += net + Math.round((net * price.taxRateBasisPoints) / 10_000);
    }
    const orderId = crypto.randomUUID();
    await this.store.saveWithEvent(
      { id: orderId, customerId, lines, totalCents: total, status: "pending" },
      { type: "OrderPlaced", orderId, customerId, lines, totalCents: total },
    );
    // Inventory and payment react to OrderPlaced; a saga marks the order confirmed or canceled.
    return { orderId, totalCents: total };
  }
}

// Usage
const catalog = new CatalogProjection();
catalog.apply({ type: "ProductPriceChanged", productId: "oat-milk-1l", priceCents: 289, taxRateBasisPoints: 0, version: 7 });
catalog.apply({ type: "ProductPriceChanged", productId: "wine-750ml", priceCents: 1_499, taxRateBasisPoints: 1_000, version: 3 });
declare const store: OrderStore;
const result = await new Checkout(catalog, store).place("c-204", [
  { productId: "oat-milk-1l", qty: 2 },
  { productId: "wine-750ml", qty: 1 },
]);
console.log(result.totalCents); // 578 + 1499 + 150 = 2227
```

checkout अब अन्य सर्विसों को कोई synchronous calls नहीं करता। यह तब काम करता है जब product, inventory, और payment सर्विसें बंद हैं, और वे ठीक होने पर events से बराबरी कर लेती हैं। tax दर कीमत के साथ data के रूप में आती है, इसलिए tax टीम अपनी सर्विस में नियम बदल सकती है और एक समन्वित release के बिना नए मान प्रकाशित कर सकती है। हर सर्विस उन events के लिए अपने types परिभाषित करती है जिन्हें यह पढ़ती है, इसलिए `ProductPriceChanged` में एक field जोड़ना किसी को नहीं तोड़ता। order को `pending` के रूप में स्वीकार करना और बाद में इसकी पुष्टि करना user-दृश्य परिणामों के साथ एक वास्तविक product निर्णय है; इसे व्यवसाय के साथ लें, केवल कोड में नहीं।

कभी-कभी ईमानदार सुधार विपरीत दिशा है: हमेशा एक साथ बदलने वाली सर्विसों को वापस एक में merge करें, या मज़बूत आंतरिक सीमाओं के साथ एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) पर लौटें, और बाद में [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) दृष्टिकोण के साथ सिद्ध seams पर सर्विसें निकालें। कम, अच्छी तरह सीमित सर्विसें कई उलझी हुई सर्विसों को हराती हैं।

## कब उपयोग करें

एक coupled बहु-सर्विस सिस्टम कभी-कभी एक उचित, अस्थायी स्थिति है:

- **एक मोनोलिथ से माइग्रेशन के बीच में।** एक मोनोलिथ को स्ट्रैंगल करते समय, प्रारंभिक निकाली गई सेवाएँ अभी भी एक डेटाबेस साझा कर सकती हैं या समन्वित रिलीज़ की ज़रूरत हो सकती है। यह एक क़दम के रूप में स्वीकार्य है, बशर्ते हर क़दम कपलिंग कम करे और अंतिम स्थिति योजनाबद्ध हो।
- **एक हॉट पथ को स्केल या अलग करना।** एक ही कोडबेस को अलग से स्केल की गई प्रक्रियाओं के रूप में डिप्लॉय करना (उदाहरण के लिए, एक वेब टियर और एक वर्कर टियर) एक वैध मोनोलिथ डिप्लॉयमेंट पैटर्न है, एक विफल माइक्रोसर्विस डिज़ाइन नहीं, जब तक कोई यह दिखावा नहीं करता कि भाग स्वतंत्र हैं।
- **नियामक या सुरक्षा अलगाव** जिसके लिए अलग प्रक्रियाएँ चाहिए, जहाँ स्वतंत्र डिप्लॉय योग्यता कभी लक्ष्य नहीं थी और टीम सभी भागों की स्वामी है।

## कब उपयोग न करें

- **जब microservices का कारण स्वतंत्र delivery था।** अगर सर्विसों को एक साथ ship करना है, तो architecture अपने मुख्य उद्देश्य में विफल रहा है; या तो decouple करें या समेकित करें।
- **जब एक छोटी टीम हर सर्विस की स्वामी है।** कई deployables की समन्वय लागत किसी भी लाभ से अधिक है; एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) सरल है।
- **जब सर्विसें tables साझा करती हैं।** साझा schema सर्विसों के बीच सबसे मज़बूत coupling है; data को एक अकेला स्वामी दें।
- **जब अनुरोध पथ कई सर्विसों के ज़रिए synchronous calls की श्रृंखला बनाते हैं।** उपलब्धता और latency गुणात्मक रूप से गिरते हैं।
- **जब हर सर्विस के लिए एक साझा domain-model library अनिवार्य है।** इसे प्रति-सर्विस अनुबंधों और tolerant readers से बदलें।

## संबंधित पैटर्न

- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): इरादा किया डिज़ाइन; एक distributed monolith स्वतंत्रता के बिना microservices है।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): स्वस्थ विकल्प जो network लागतों के बिना modular सीमाएँ रखता है, और एक अच्छा शुरुआती बिंदु।
- [साझा डेटाबेस](../साझा-डेटाबेस/): वह एकीकरण शैली जो सबसे अधिक बार एक distributed monolith को बाँधती है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): data स्वामित्व नियम जो सबसे मज़बूत coupling हटाता है।
- [नैनोसर्विसेज़](../नैनोसर्विसेज़/): बहुत बारीक विभाजन की संबंधित विफलता; अक्सर बातूनी, coupled सर्विसों का एक कारण, लेकिन coupling के बजाय आकार द्वारा परिभाषित।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): व्यावसायिक क्षमताओं से मेल खाने वाली सर्विस सीमाएँ खींचने के लिए domain-driven design उपकरण।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): lockstep end-to-end परीक्षण के बिना स्वतंत्र रूप से release की गई सर्विसों के बीच संगतता सत्यापित करता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): क्रमिक migration दृष्टिकोण जो एक बड़े क़दम में एक distributed monolith बनाने से बचाता है।

## संदर्भ और आगे पढ़ने के लिए

- Sam Newman, *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*, O'Reilly Media, 2019। distributed monolith और एक बनाए बिना विघटित कैसे करें पर चर्चा करता है। <https://samnewman.io/books/monolith-to-microservices/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly Media, 2021। coupling प्रकार, स्वतंत्र deploy योग्यता, और सर्विसों के बीच जानकारी छिपाना। <https://samnewman.io/books/building_microservices_2nd_edition/>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018। database per service, sagas, transactional outbox, और व्यावसायिक क्षमता द्वारा विघटन। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Shared database”, microservices.io। <https://microservices.io/patterns/data/shared-database.html>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, “MonolithFirst”, martinfowler.com, 2015। <https://martinfowler.com/bliki/MonolithFirst.html>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018। ढीले coupled architecture और स्वतंत्र deployment को delivery प्रदर्शन से जोड़ता है।
- Matthew Skelton और Manuel Pais, *Team Topologies*, IT Revolution Press, 2019। टीम सीमाओं और सर्विस सीमाओं को संरेखित करना।
- Wikipedia, “Fallacies of distributed computing”। <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
