---
title: बाउंडेड कॉन्टेक्स्ट
slug: बाउंडेड-कॉन्टेक्स्ट
category: domain-driven-design
kind: pattern
summary: एक मॉडल और उसकी भाषा के चारों ओर एक स्पष्ट सीमा खींचें, ताकि एक बड़े सिस्टम के हर हिस्से का अपना एक संगत मॉडल हो सके।
aliases:
  - परिबद्ध संदर्भ
  - बाउंडेड कॉन्टेक्स्ट
  - संदर्भ
  - Bounded Context
  - Context
tags:
  - domain-modeling
  - strategic-design
  - modularity
  - microservices
related:
  - सर्वव्यापी-भाषा
  - कॉन्टेक्स्ट-मैप
  - एंटी-करप्शन-लेयर
  - सबडोमेन-के-अनुसार-विभाजन
  - मॉड्यूलर-मोनोलिथ
  - माइक्रोसर्विस-आर्किटेक्चर
  - शेयर्ड-कर्नेल
  - कोर-डोमेन
---
# बाउंडेड कॉन्टेक्स्ट

## सारांश

एक bounded context एक स्पष्ट सीमा है जिसके भीतर एक domain मॉडल, और एक [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/), परिभाषित और संगत रखा जाता है। सीमा के अंदर हर शब्द का एक अर्थ है और मॉडल का एक स्वामी है। उसके बाहर, दूसरे संदर्भ उन्हीं वास्तविक-दुनिया की चीज़ों को अलग तरह मॉडल करने के लिए स्वतंत्र हैं, और संदर्भों के बीच संबंध आकस्मिक के बजाय स्पष्ट बनाए जाते हैं।

## अन्य नाम

संदर्भ (Context)। लोग कभी-कभी “सर्विस सीमा” या “module सीमा” कहते हैं, लेकिन वे कार्यान्वयन विकल्पों का नाम हैं, मॉडलिंग विचार का नहीं।

## उद्देश्य

पूरे उद्यम के लिए एक एकीकृत मॉडल छोड़कर, और इसके बजाय सिस्टम को ऐसे हिस्सों में विभाजित करके जिनमें से हर एक का एक अकेला, सुसंगत मॉडल हो, उनके बीच स्पष्ट अनुवाद के साथ, बड़े सिस्टमों को समझने योग्य रखें।

## समस्या

एक ऑनलाइन खुदरा विक्रेता पर विचार करें जिसके सभी सिस्टम एक `Product` class और एक `products` table साझा करते हैं। merchandising को एक उत्पाद में marketing copy, चित्र, श्रेणियाँ, और एक मूल्य चाहिए। गोदाम को आयाम, वज़न, bin स्थान, और हाथ में stock चाहिए। shipping को ख़तरनाक-सामग्री flags और उसे ले जाने की अनुमति वाले carriers चाहिए। finance को एक कर कोड और एक लागत आधार चाहिए।

पाँच वर्षों में, `Product` 140 fields तक बढ़ गया है। आधे nullable हैं क्योंकि वे केवल कुछ विभागों पर लागू होते हैं। गोदाम टीम चाहती है कि “उत्पाद” का मतलब एक भौतिक stock-keeping unit (SKU) हो, इसलिए तीन आकारों में एक T-shirt तीन उत्पाद है; merchandising चाहती है कि इसका मतलब T-shirt हो, आकारों को variants के रूप में। दोनों अर्थ कोड में हैं, एक `parentId` और बहुत सारे सशर्त तर्क से भिन्न किए गए। `Product` के हर बदलाव को चार टीमों की स्वीकृति चाहिए, और हर deployment एक ऐसे विभाग को तोड़ने का जोखिम उठाता है जिससे किसी ने परामर्श नहीं किया।

हर विभाग अपने काम के लिए सही है कि एक उत्पाद क्या है। ग़लती यह धारणा है कि एक मॉडल होना चाहिए। वह धारणा एक ऐसा मॉडल बनाती है जो सबके लिए ग़लत है, साथ में उसके चारों ओर एक समन्वय bottleneck।

## संदर्भ और प्रभावी कारक

- **बड़े domains में कई मान्य मॉडल होते हैं।** “उत्पाद,” “ग्राहक,” और “खाता” जैसे शब्दों के एक व्यवसाय के अलग हिस्सों में वैध रूप से अलग अर्थ होते हैं।
- **एक एकीकृत मॉडल महँगा है।** हर विभाग के दृष्टिकोण का सामंजस्य अंतहीन बातचीत माँगता है और एक फूला हुआ समझौता देता है।
- **टीमों को स्वायत्तता चाहिए।** एक टीम को हर दूसरी टीम से समन्वय किए बिना अपना मॉडल बदलने में सक्षम होना चाहिए।
- **व्यवसाय को अभी भी एकीकरण चाहिए।** sales में रखा एक ऑर्डर गोदाम में एक shipment और finance में एक invoice बनना चाहिए।
- **सीमाओं की कुछ लागत है।** हर सीमा का मतलब अनुवाद, दोहराया डेटा, और संदर्भों के बीच संभावित असंगति है।
- **अस्पष्ट सीमाएँ सबसे ख़राब मामला हैं।** मॉडल जो किसी के ध्यान दिए बिना धुँधले हो जाते हैं ([बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/)) आपको एकीकरण की लागत देते हैं और कोई स्पष्टता नहीं।

## समाधान

स्पष्ट रूप से उस संदर्भ को परिभाषित करें जिसके भीतर एक मॉडल लागू होता है। Evans का मार्गदर्शन है कि सीमाएँ टीम संगठन, application के विशिष्ट हिस्सों के भीतर उपयोग, और codebases और डेटाबेस schemas जैसी भौतिक अभिव्यक्तियों के संदर्भ में निर्धारित करें, और उन सीमाओं के भीतर मॉडल को सख़्ती से संगत रखें जबकि उनके बाहर के मुद्दों से विचलित न हों।

आवश्यक कदम हैं:

- **संदर्भ को नाम दें।** “Catalog,” “Warehouse,” “Shipping,” “Billing।” नाम संगठन के बात करने के तरीक़े का हिस्सा बन जाता है।
- **इसे एक मॉडल और एक भाषा दें।** Warehouse के अंदर, “उत्पाद” का मतलब भौतिक SKU हो सकता है, बस।
- **इसे एक स्वामी दें।** आदर्श रूप से एक टीम एक संदर्भ की स्वामी है। एक संदर्भ साझा करने वाली कई टीमें समन्वय समस्या फिर से बनाती हैं। (एक टीम एक से अधिक संदर्भ की स्वामी हो सकती है।)
- **जहाँ आप कर सकें सीमा को भौतिक बनाएँ।** एक अलग module या package, एक अलग schema, एक अलग deployable, एक अलग repository। सीमा जितनी मज़बूत, वह उतनी कम क्षरित होती है, और एकीकरण उतना अधिक महँगा।
- **स्पष्ट रूप से एकीकृत करें।** संदर्भ प्रकाशित अनुबंधों के ज़रिए संवाद करते हैं: events, APIs, या files, किनारे पर अनुवाद के साथ। संबंधों को एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर दर्ज करें।

प्रतिभागी हैं:

- **संदर्भ**: एक मॉडल, उसका कोड, और आमतौर पर उसका डेटा रखने वाली एक नामित सीमा।
- **मॉडल और भाषा**: संदर्भ के अंदर संगत, पड़ोसियों से भिन्न होने के लिए स्वतंत्र।
- **स्वामी टीम**।
- **एकीकरण बिंदु**: प्रकाशित interfaces और अनुवादक, जैसे एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) या [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/)।

समस्या स्थान को समाधान स्थान से अलग करना मदद करता है। एक *subdomain* ([सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) और [कोर डोमेन](../कोर-डोमेन/) देखें) व्यवसाय का एक हिस्सा है। एक bounded context software का एक हिस्सा है। वे अक्सर एक-से-एक मेल खाते हैं, और वह एक अच्छा लक्ष्य है, लेकिन एक legacy संदर्भ कई subdomains में फैल सकता है, और एक जटिल subdomain की सेवा एक से अधिक संदर्भ कर सकते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Catalog["Catalog context"]
        CP["Product: title, description, variants, price"]
    end
    subgraph Warehouse["Warehouse context"]
        WS["StockItem: sku, bin, quantity on hand"]
    end
    subgraph Shipping["Shipping context"]
        SP["Parcel: weight, dimensions, hazmat class"]
    end
    Catalog -- "ProductVariantPublished event" --> Warehouse
    Warehouse -- "StockReserved event" --> Shipping
```

हर box अतिव्यापी वास्तविकता का एक अलग मॉडल है। catalog का `Product` और गोदाम का `StockItem` उसी T-shirt को संदर्भित करते हैं, लेकिन कोई भी मॉडल दूसरे के fields नहीं रखता। वे केवल एक पहचानकर्ता (SKU) साझा करते हैं और events के ज़रिए संवाद करते हैं जिनका आकार एक जान-बूझकर अनुबंध है। हर box के अंदर, टीम स्वतंत्र रूप से नाम बदल, विभाजित, और refactor कर सकती है जब तक अनुबंध बना रहे।

## उदाहरण

उदाहरण एक TypeScript codebase में दो संदर्भ दिखाता है, एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) के रूप में संरचित। हर संदर्भ का एक उत्पाद का अपना मॉडल है। catalog एक एकीकरण event प्रकाशित करता है; गोदाम सीमा पर उसे अपने शब्दों में अनुवाद करता है।

```typescript
// contexts/catalog/model.ts: the Catalog context's language
export interface Variant {
  sku: string;
  size: "S" | "M" | "L" | "XL";
  color: string;
}

export class Product {
  constructor(
    readonly productId: string,
    public title: string,
    public description: string,
    public priceCents: number,
    readonly variants: Variant[],
  ) {}
}

// contexts/catalog/contract.ts: the published contract, versioned on purpose
import type { Product } from "./model";

export interface ProductVariantPublishedV1 {
  type: "catalog.ProductVariantPublished.v1";
  sku: string;
  productTitle: string;
  size: string;
  color: string;
  shippingWeightGrams: number;
}

export function toPublishedEvents(product: Product, weights: Map<string, number>): ProductVariantPublishedV1[] {
  return product.variants.map((variant) => ({
    type: "catalog.ProductVariantPublished.v1",
    sku: variant.sku,
    productTitle: product.title,
    size: variant.size,
    color: variant.color,
    shippingWeightGrams: weights.get(variant.sku) ?? 0,
  }));
}
```

गोदाम catalog का `Product` import नहीं करता। यह केवल प्रकाशित अनुबंध जानता है, और तुरंत उसे अपने मॉडल में बदलता है, जहाँ एक SKU एक bin स्थान और एक मात्रा के साथ एक stock item है।

```typescript
// contexts/warehouse/model.ts: the Warehouse context's language

export class StockItem {
  private onHand = 0;
  private reserved = 0;

  constructor(
    readonly sku: string,
    readonly label: string,
    readonly weightGrams: number,
    public binLocation: string | null = null,
  ) {}

  receive(quantity: number): void {
    if (quantity <= 0) throw new Error("Received quantity must be positive");
    this.onHand += quantity;
  }

  reserve(quantity: number): boolean {
    if (this.available < quantity) return false;
    this.reserved += quantity;
    return true;
  }

  get available(): number {
    return this.onHand - this.reserved;
  }
}

export interface StockItemRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
  save(item: StockItem): Promise<void>;
}

// contexts/warehouse/inbound.ts: translation at the boundary
import { StockItem, type StockItemRepository } from "./model";
import type { ProductVariantPublishedV1 } from "../catalog/contract";

export class CatalogEventTranslator {
  constructor(private readonly stockItems: StockItemRepository) {}

  async onVariantPublished(event: ProductVariantPublishedV1): Promise<void> {
    if (await this.stockItems.findBySku(event.sku)) return; // idempotent: already known
    const label = `${event.productTitle} / ${event.size} / ${event.color}`;
    await this.stockItems.save(new StockItem(event.sku, label, event.shippingWeightGrams));
  }
}
```

इसे साथ जोड़ना, यहाँ स्पष्टता के लिए एक in-memory bus और repository के साथ:

```typescript
import { Product } from "./contexts/catalog/model";
import { toPublishedEvents } from "./contexts/catalog/contract";
import { StockItem, type StockItemRepository } from "./contexts/warehouse/model";
import { CatalogEventTranslator } from "./contexts/warehouse/inbound";

class InMemoryStockItems implements StockItemRepository {
  private readonly items = new Map<string, StockItem>();
  async findBySku(sku: string) { return this.items.get(sku); }
  async save(item: StockItem) { this.items.set(item.sku, item); }
}

const stockItems = new InMemoryStockItems();
const translator = new CatalogEventTranslator(stockItems);

const tee = new Product("prd-100", "Harbor Tee", "Heavyweight cotton tee", 2_800, [
  { sku: "HT-NVY-M", size: "M", color: "navy" },
  { sku: "HT-NVY-L", size: "L", color: "navy" },
]);

for (const event of toPublishedEvents(tee, new Map([["HT-NVY-M", 210], ["HT-NVY-L", 230]]))) {
  await translator.onVariantPublished(event);
}

const medium = await stockItems.findBySku("HT-NVY-M");
medium?.receive(40);
console.log(medium?.label, medium?.available); // "Harbor Tee / M / navy" 40
```

catalog अब गोदाम के ध्यान दिए बिना SEO fields, bundle उत्पाद जोड़ सकता है, या `title` का नाम बदल सकता है, जब तक `ProductVariantPublishedV1` स्थिर रहता है। गोदाम catalog को फुलाए बिना lot संख्याएँ और समाप्ति तिथियाँ जोड़ सकता है। एक वास्तविक modular monolith में, आप नियम “गोदाम केवल `catalog/contract` import करता है” को एक lint नियम या एक architecture test से लागू करेंगे, क्योंकि सीमा केवल अपने प्रवर्तन जितनी मज़बूत है। microservices में, event एक broker पर यात्रा करेगा, और सीमा network और [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) द्वारा लागू होगी।

## कब उपयोग करें

- सिस्टम इतना बड़ा है कि एक मॉडल को उन्हीं अवधारणाओं के परस्पर विरोधी दृष्टिकोणों वाले विभागों की सेवा करनी होगी।
- आप अलग meetings में एक ही शब्द को अलग अर्थों के साथ उपयोग होते सुनते हैं (billing में “खाता” बनाम identity में “खाता”)।
- कई टीमें सिस्टम पर काम करती हैं और साझा classes या tables में एक-दूसरे के बदलावों पर पैर रखती हैं।
- आप सर्विसों में एक विघटन की योजना बना रहे हैं और आपको ऐसी सीमाएँ चाहिए जो तकनीक के बजाय व्यवसाय का अनुसरण करें।
- आप एक legacy या third-party सिस्टम के साथ एकीकृत करते हैं जिसका मॉडल आप अपनाना नहीं चाहते।

## कब उपयोग न करें

- एक टीम और एक सुसंगत शब्दावली वाला एक छोटा application। एक संदर्भ पूरा सिस्टम है; आंतरिक सीमाएँ खींचना बिना लाभ के अनुवाद जोड़ता है।
- तकनीकी परत द्वारा विभाजित करने के लिए (एक “UI संदर्भ” और एक “डेटाबेस संदर्भ”)। संदर्भ मॉडलों और भाषा का अनुसरण करते हैं, tiers का नहीं; उस चिंता के लिए [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) देखें।
- जब सीमाएँ किसी के domain को समझने से पहले खींची जाती हैं। समय से पहले, कठोर सीमाएँ (विशेष रूप से अलग सर्विसों के रूप में) हिलाने में महँगी हैं; modules से शुरू करें और उन्हें बाद में दृढ़ करें।
- एक वास्तव में साझा, स्थिर अवधारणा को दोहराने के बहाने के रूप में जिस पर दोनों पक्षों को सहमत होना चाहिए। कभी-कभी एक छोटा [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) दो मॉडलों और अनुवाद से सस्ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर मॉडल सुसंगत और समझने लायक छोटा रहता है | हर सीमा पर अनुवाद कोड |
| टीमें अपना मॉडल स्वतंत्र रूप से बदल सकती हैं | एक ही चीज़ के बारे में डेटा संदर्भों में दोहराया जाता है |
| भाषा सटीक है क्योंकि उसका दायरा सीमित है | संदर्भ-पार संगति आमतौर पर अंततः होती है, तुरंत नहीं |
| modules, सर्विसों, और टीम स्वामित्व के लिए स्वाभाविक जोड़ | ग़लत सीमाएँ हिलाने में महँगी हैं, विशेष रूप से एक बार वितरित होने पर |
| legacy और third-party मॉडलों को अलग किया जा सकता है | स्वामित्व पर संगठनात्मक सहमति चाहिए |

केंद्रीय तनाव स्वायत्तता और एकीकरण के बीच है। मज़बूत, स्पष्ट सीमाएँ हर संदर्भ को तेज़ी से विकसित होने और उसके मॉडल को साफ़ रखने देती हैं, लेकिन हर सीमा को अनुवाद, दोहराया डेटा, और अनुबंध चाहिए जिन्हें किसी को बनाए रखना होगा। कमज़ोर सीमाएँ आज एकीकरण को सस्ता बनाती हैं और कल सिस्टम को एक उलझे मॉडल में बदल देती हैं। सीमाएँ वहाँ चुनें जहाँ भाषा बदलती है और जहाँ टीम स्वामित्व स्वाभाविक रूप से विभाजित होता है, और उनकी मज़बूती को इसके अनुपात में बनाएँ कि दोनों पक्षों को कितनी स्वतंत्रता से चलना है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भाषाई जोड़ों की तलाश करें।** वे जगहें जहाँ एक शब्द का अर्थ बदलता है, या जहाँ अलग विभागों के विशेषज्ञ असहमत होते हैं, सीमाओं के लिए मज़बूत उम्मीदवार हैं।
- **टीमों के साथ संरेखित करें।** [कॉनवे का नियम](../कॉनवे-का-नियम/) कहता है कि आपकी सिस्टम संरचना आपकी संचार संरचना को दर्पण करेगी। इसे जान-बूझकर उपयोग करें: जहाँ संभव हो प्रति संदर्भ एक टीम।
- **संदर्भ का मतलब microservice नहीं।** एक bounded context एक monolith में एक package, सर्विसों का एक समूह, या एक सर्विस हो सकता है। microservices को एक संदर्भ से इस तरह छोटा नहीं होना चाहिए कि एक मॉडल एक network पर विभाजित हो।
- **पहचानकर्ता साझा करें, मॉडल नहीं।** संदर्भ आमतौर पर IDs (SKU, ग्राहक संख्या) साझा करते हैं और बाक़ी सब कुछ अनुवाद करते हैं।
- **एकीकरण अनुबंधों को version करें।** प्रकाशित events और APIs को versions वाले उत्पादों के रूप में मानें, और उन्हें परखने के लिए [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) पर विचार करें।
- **सीमा लागू करें।** निर्भरता नियम, अलग schemas, और code ownership files एक in-process सीमा को क्षरित होने से रोकती हैं।
- **सीमाओं पर फिर से विचार करें।** जैसे-जैसे समझ बढ़ती है, संदर्भ विभाजित होते हैं और कभी-कभी विलय होते हैं। वर्तमान [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) बनाएँ और वास्तविकता बदलने पर उसे अपडेट करें।

## ज्ञात उपयोग

- एवन्स के *Domain-Driven Design* ने एक cargo सिस्टम में booking और shipping संदर्भों जैसे उदाहरणों के साथ पैटर्न प्रस्तुत किया।
- माइक्रोसॉफ़्ट का microservices architecture मार्गदर्शन bounded contexts को सर्विस सीमाओं के प्रारंभिक बिंदु के रूप में उपयोग करता है, उसके eShopOnContainers संदर्भ application सहित।
- क्रिस Richardson का microservices.io catalog subdomain द्वारा सर्विस विघटन को सीधे DDD bounded contexts से जोड़ता है।
- स्व-निहित सिस्टम और कई modular monolith डिज़ाइन bounded contexts को अपनी modularity की इकाई के रूप में उपयोग करते हैं।

## संबंधित पैटर्न

- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): वह भाषा जिसका दायरा एक bounded context परिभाषित करता है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): संदर्भों और उनके बीच संबंधों का मानचित्र।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक अनुवादक सीमा जो एक संदर्भ को एक विदेशी मॉडल से बचाती है।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): दो संदर्भों के बीच एक जान-बूझकर, छोटा अतिव्यापन।
- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): सर्विस सीमाएँ खोजने के लिए subdomains और संदर्भों का उपयोग करता है।
- [कोर डोमेन](../कोर-डोमेन/): वह subdomain जिसका संदर्भ सबसे अधिक मॉडलिंग निवेश का पात्र है।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): लागू modules के रूप में संदर्भों वाला एक deployable।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): एक शैली जहाँ संदर्भ अक्सर स्वतंत्र रूप से deploy योग्य सर्विसें बनते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 2, “Domains, Subdomains, and Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
- Microsoft, “Designing a DDD-oriented microservice”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Chris Richardson, “Pattern: Decompose by subdomain”, microservices.io। <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
