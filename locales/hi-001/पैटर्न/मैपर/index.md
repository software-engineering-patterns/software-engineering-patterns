---
title: मैपर
slug: मैपर
category: enterprise-application
kind: pattern
summary: डेटा का आदान-प्रदान करने वाले दो सबसिस्टम के बीच एक स्वतंत्र ऑब्जेक्ट रखें, ताकि हर एक दूसरे या mapper के अस्तित्व को जाने बिना काम कर सके।
aliases:
  - मैपर
  - Mapper
tags:
  - poeaa
  - decoupling
  - integration
  - translation
related:
  - डेटा-मैपर
  - गेटवे
  - मीडिएटर
  - ऑब्ज़र्वर
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - मैसेज-ट्रांसलेटर
  - मैसेजिंग-मैपर
  - एंटी-करप्शन-लेयर
---
# मैपर

## सारांश

एक mapper एक ऑब्जेक्ट है जो दो स्वतंत्र ऑब्जेक्ट या सबसिस्टम के बीच संचार स्थापित करता है, जहाँ किसी भी पक्ष को दूसरे पर निर्भर नहीं होना चाहिए। यह एक पक्ष से पढ़ता है, अनुवाद करता है, और दूसरे पक्ष पर लिखता है, और कोई भी पक्ष नहीं जानता कि mapper वहाँ है। Fowler इसे *Patterns of Enterprise Application Architecture* में एक आधार पैटर्न के रूप में सूचीबद्ध करते हैं; इसका सबसे प्रसिद्ध विशेषीकरण [डेटा मैपर](../डेटा-मैपर/) है, जो एक डोमेन मॉडल को एक रिलेशनल डेटाबेस से जोड़ता है बिना किसी के दूसरे के बारे में जाने।

## उद्देश्य

दो सबसिस्टम को एक-दूसरे से पूरी तरह अलग रखें जबकि फिर भी उनके बीच डेटा ले जाएँ, दोनों पक्षों का सारा ज्ञान एक तीसरे ऑब्जेक्ट में रखकर जो दोनों के बाहर बैठता है।

## समस्या

एक फ़र्नीचर रिटेलर के पास अलग टीमों द्वारा बनाए दो सबसिस्टम हैं। गोदाम सिस्टम हर साइट पर स्टॉक को अपने शब्दों में ट्रैक करता है: `SOFA-GRY-3S` जैसे आइटम कोड, हाथ में इकाइयाँ, आरक्षित इकाइयाँ, और तीन वितरण केंद्रों के लिए साइट आइडेंटिफ़ायर। स्टोरफ़्रंट कैटलॉग ग्राहकों को एक उपलब्धता बैज (“स्टॉक में”, “केवल कुछ बचे”, “स्टॉक में नहीं”) और एक “यहाँ से ship होता है” क्षेत्र के साथ एक प्रोडक्ट पेज दिखाता है, मार्केटिंग द्वारा सौंपी गई प्रोडक्ट IDs से keyed।

स्टोरफ़्रंट को सेकंडों में स्टॉक बदलाव दर्शाने हैं। स्पष्ट समाधान है कि गोदाम कोड हर स्टॉक बदलाव पर कैटलॉग को कॉल करे, या कैटलॉग हर पेज view पर गोदाम टेबल को क्वेरी करे। दोनों एक निर्भरता बनाते हैं जो कोई भी टीम नहीं चाहती। अगर गोदाम कैटलॉग को कॉल करता है, तो गोदाम कोड को अब बैज, मार्केटिंग प्रोडक्ट IDs, और स्टोरफ़्रंट क्षेत्रों के बारे में जानना होगा, और हर कैटलॉग बदलाव स्टॉक प्रसंस्करण तोड़ने का जोखिम रखता है। अगर कैटलॉग गोदाम टेबल पढ़ता है, तो एक गोदाम स्कीमा बदलाव प्रोडक्ट पेज बंद कर देता है।

इससे भी बुरा, दोनों के बीच मैपिंग वास्तविक बिज़नेस लॉजिक है। एक प्रोडक्ट ID कई आइटम कोड से मेल खा सकती है (एक ही सोफ़ा एक flat-packed और एक assembled संस्करण में)। “केवल कुछ बचे” का मतलब सभी साइटों में पाँच से कम बिक्री योग्य इकाइयाँ हैं, जहाँ बिक्री योग्य का मतलब हाथ में घटा आरक्षित है। “यहाँ से ship होता है” इस पर निर्भर है कि किन साइटों में स्टॉक है। वह लॉजिक किसी भी टीम के मूल मॉडल का नहीं, फिर भी किसी को उसका मालिक होना होगा।

## संदर्भ और प्रभावी कारक

- **हर सबसिस्टम अपने आप में समझने योग्य होना चाहिए।** उसका मॉडल उसके अपने डोमेन को दर्शाना चाहिए, उसके पड़ोसी के नहीं।
- **सबसिस्टम को फिर भी डेटा का आदान-प्रदान करना है।** एक पक्ष पर बदलाव दूसरे पर दिखने चाहिए, कभी-कभी जल्दी।
- **अनुवाद लॉजिक वास्तविक लॉजिक है।** आइडेंटिफ़ायर मैपिंग, इकाई रूपांतरण, समेकन, और सीमाओं को एक घर और टेस्ट चाहिए।
- **टीमें और release चक्र भिन्न हैं।** किसी भी पक्ष को केवल इसलिए एक release समन्वित नहीं करना चाहिए कि दूसरा बदला।
- **किसी चीज़ को mapper ट्रिगर करना होगा।** अगर कोई भी पक्ष इसके बारे में नहीं जानता, तो इसे एक तीसरे पक्ष द्वारा या एक पक्ष द्वारा पहले से प्रकाशित इवेंट सुनकर चलाया जाना चाहिए।
- **अतिरिक्त परतें प्रयास लेती हैं।** एक mapper दो मॉडल का ज्ञान रखने वाला एक और घटक है, इसलिए यह किसी भी पक्ष के बदलने पर बदलता है।

## समाधान

एक ऑब्जेक्ट बनाएँ जो दोनों पक्षों को जानता है और जिसे कोई भी पक्ष नहीं जानता। mapper एक सबसिस्टम से उस सबसिस्टम के सामान्य इंटरफ़ेस के ज़रिए डेटा पढ़ता है, उसे दूसरे सबसिस्टम के शब्दों में अनुवाद करता है, और दूसरे के सामान्य इंटरफ़ेस के ज़रिए लिखता है। हर सबसिस्टम अपना मॉडल और अपना सार्वजनिक API रखता है, व्यवस्था से अनजान।

क्योंकि सबसिस्टम mapper को नहीं जानते, वे इसे सीधे कॉल नहीं कर सकते। Fowler इसे चलाने के दो आम तरीके नोट करते हैं: एक तीसरा पक्ष (जैसे एक [सर्विस लेयर](../सर्विस-लेयर/) ऑपरेशन या एप्लिकेशन का composition root) इसे चलाता है, या mapper उन इवेंट के एक [ऑब्ज़र्वर](../ऑब्ज़र्वर/) के रूप में पंजीकृत होता है जिन्हें एक सबसिस्टम पहले से अपने कारणों से प्रकाशित करता है।

प्रतिभागी हैं:

- **सोर्स सबसिस्टम**: अपने डेटा का मालिक है और उसे अपने इंटरफ़ेस या इवेंट के ज़रिए प्रकाशित करता है।
- **लक्ष्य सबसिस्टम**: अपने इंटरफ़ेस के ज़रिए डेटा स्वीकार करता है।
- **Mapper**: अनुवाद नियम, आइडेंटिफ़ायर पत्राचार, और कोई भी समेकन रखता है। यह दोनों पक्षों पर निर्भर है; इसे शुरू करने वाले को छोड़कर कुछ भी इस पर निर्भर नहीं।
- **ट्रिगर**: इवेंट सदस्यता या तीसरे-पक्ष का कॉलर जो mapper चलाता है।

Mapper को पड़ोसी पैटर्न से मिलाना आसान है:

- एक [गेटवे](../गेटवे/) को उसका क्लाइंट कॉल करता है; क्लाइंट gateway को जानता है और उसके इंटरफ़ेस पर निर्भर है। एक mapper के साथ, कोई भी पक्ष नहीं जानता कि वह मौजूद है।
- एक [मीडिएटर](../मीडिएटर/) उन ऑब्जेक्ट का समन्वय करता है जो उससे अवगत हैं और उसके ज़रिए बात करते हैं। एक mapper के सबसिस्टम उससे अनजान हैं।
- एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) assembler एक डोमेन मॉडल और एक तार फ़ॉर्मेट के बीच एक mapper है, और [डेटा मैपर](../डेटा-मैपर/) एक डोमेन मॉडल और एक डेटाबेस स्कीमा के बीच एक है।
- messaging सिस्टम में, वही विचार [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) (संदेश फ़ॉर्मेट के बीच) और [मैसेजिंग मैपर](../मैसेजिंग-मैपर/) (डोमेन ऑब्जेक्ट और संदेशों के बीच) के रूप में दिखता है।

## संरचना

```mermaid
flowchart LR
    subgraph Warehouse
        L[StockLedger]
    end
    subgraph Storefront
        C[Catalog]
    end
    L -- "stockChanged event" --> M[StockAvailabilityMapper]
    M -- "reads per-site stock" --> L
    M -- "setAvailability(productId, badge, regions)" --> C
    Root[Composition root] -. "creates and subscribes" .-> M
```

गोदाम लेजर `stockChanged` इवेंट प्रकाशित करता है, जो वह अपनी रिपोर्ट और पुनःऑर्डर लॉजिक के लिए वैसे भी करेगा। composition root mapper बनाता है और उसे सदस्य बनाता है। हर इवेंट पर, mapper देखता है कि आइटम किस प्रोडक्ट का है, उस प्रोडक्ट के हर आइटम कोड का स्टॉक पढ़ता है, बैज और क्षेत्र गणित करता है, और कैटलॉग को कॉल करता है। तीर दिखाते हैं कि गोदाम और स्टोरफ़्रंट के बीच कोई किनारा नहीं।

## उदाहरण

हर सबसिस्टम अपनी शब्दावली में अपना इंटरफ़ेस उजागर करता है। कोई भी दूसरे से या mapper से कुछ import नहीं करता।

```typescript
// warehouse/ledger.ts: knows nothing about the storefront
export type SiteId = "ATL" | "DAL" | "RNO";
export interface StockLevel { itemCode: string; siteId: SiteId; onHandUnits: number; reservedUnits: number }
export interface StockChanged { itemCode: string; siteId: SiteId; occurredAt: Date }

export interface StockLedger {
  levelsFor(itemCode: string): Promise<StockLevel[]>;
  onStockChanged(listener: (event: StockChanged) => void | Promise<void>): () => void; // returns unsubscribe
}

// storefront/catalog.ts: knows nothing about the warehouse
export type AvailabilityBadge = "in-stock" | "low-stock" | "out-of-stock";
export type ShippingRegion = "east" | "central" | "west";

export interface Catalog {
  setAvailability(productId: string, badge: AvailabilityBadge, shipsFrom: ShippingRegion[]): Promise<void>;
}
```

mapper दोनों शब्दावलियाँ और उन्हें जोड़ने वाले नियम जानता है:

```typescript
// integration/stock-availability-mapper.ts
import type { Catalog, ShippingRegion, AvailabilityBadge } from "../storefront/catalog";
import type { SiteId, StockChanged, StockLedger } from "../warehouse/ledger";

export interface ItemCatalogLink { itemCode: string; productId: string }

const REGION_BY_SITE: Record<SiteId, ShippingRegion> = { ATL: "east", DAL: "central", RNO: "west" };

export class StockAvailabilityMapper {
  private readonly productByItem = new Map<string, string>();
  private readonly itemsByProduct = new Map<string, string[]>();

  constructor(
    private readonly ledger: StockLedger,
    private readonly catalog: Catalog,
    links: ItemCatalogLink[],
    private readonly lowStockThreshold = 5,
  ) {
    for (const { itemCode, productId } of links) {
      this.productByItem.set(itemCode, productId);
      this.itemsByProduct.set(productId, [...(this.itemsByProduct.get(productId) ?? []), itemCode]);
    }
  }

  start(): () => void {
    return this.ledger.onStockChanged((event) => this.handle(event));
  }

  async handle(event: StockChanged): Promise<void> {
    const productId = this.productByItem.get(event.itemCode);
    if (!productId) return; // internal items (packaging, spare parts) are not sold online
    await this.syncProduct(productId);
  }

  async syncProduct(productId: string): Promise<void> {
    const itemCodes = this.itemsByProduct.get(productId) ?? [];
    const levels = (await Promise.all(itemCodes.map((code) => this.ledger.levelsFor(code)))).flat();

    const sellableBySite = new Map<SiteId, number>();
    for (const level of levels) {
      const sellable = Math.max(0, level.onHandUnits - level.reservedUnits);
      sellableBySite.set(level.siteId, (sellableBySite.get(level.siteId) ?? 0) + sellable);
    }

    const total = [...sellableBySite.values()].reduce((sum, units) => sum + units, 0);
    const badge: AvailabilityBadge =
      total === 0 ? "out-of-stock" : total < this.lowStockThreshold ? "low-stock" : "in-stock";
    const regions = [...sellableBySite]
      .filter(([, units]) => units > 0)
      .map(([site]) => REGION_BY_SITE[site])
      .sort();

    await this.catalog.setAvailability(productId, badge, regions);
  }
}
```

composition root एकमात्र जगह है जो तीनों को जानती है:

```typescript
import { StockAvailabilityMapper } from "./integration/stock-availability-mapper";
import type { Catalog } from "./storefront/catalog";
import type { StockLedger } from "./warehouse/ledger";

declare const ledger: StockLedger;
declare const catalog: Catalog;
declare function loadItemCatalogLinks(): Promise<{ itemCode: string; productId: string }[]>;

const mapper = new StockAvailabilityMapper(ledger, catalog, await loadItemCatalogLinks());
const stop = mapper.start();

// A nightly reconciliation uses the same mapper as a third-party trigger.
export async function reconcileAll(productIds: string[]): Promise<void> {
  for (const id of productIds) await mapper.syncProduct(id);
}

process.on("SIGTERM", stop);
```

गोदाम टीम साइटों का नाम बदल सकती है, एक चौथा वितरण केंद्र जोड़ सकती है, या आरक्षण कैसे काम करता है बदल सकती है, और कैटलॉग टीम बैज फिर से डिज़ाइन कर सकती है, एक-दूसरे के कोड को छुए बिना। केवल mapper और उसके टेस्ट बदलते हैं, और वे टेस्ट सरल हैं: कुछ स्टॉक स्तरों वाला एक नक़ली लेजर, कॉल दर्ज करने वाला एक नक़ली कैटलॉग, और बैज और क्षेत्रों पर assertions।

## कब उपयोग करें

- दो सबसिस्टम को डेटा का आदान-प्रदान करना है, और आप नहीं चाहते कि कोई भी दूसरे पर निर्भर हो।
- सबसिस्टम अलग टीमों के स्वामित्व में हैं या अलग कार्यक्रमों पर release होते हैं।
- अनुवाद में वास्तविक नियम शामिल हैं (आइडेंटिफ़ायर पत्राचार, समेकन, सीमाएँ, इकाई रूपांतरण) जो किसी भी पक्ष के नहीं।
- एक पक्ष पहले से इवेंट प्रकाशित करता है या क्वेरी उजागर करता है जिन्हें एक तीसरा पक्ष मैपिंग चलाने के लिए उपयोग कर सकता है।
- आप किसी भी पक्ष के बदले जाने की अपेक्षा करते हैं, जैसे एक नया गोदाम सिस्टम या एक headless स्टोरफ़्रंट, और चाहते हैं कि बदलाव एक घटक तक सीमित रहे।

## कब उपयोग न करें

- एक सबसिस्टम दूसरे का क्लाइंट है और उचित रूप से उस पर निर्भर हो सकता है। क्लाइंट के स्वामित्व वाला एक [गेटवे](../गेटवे/) सरल है।
- दोनों पक्ष इतने कसकर संबंधित हैं कि वे एक मॉडल साझा करते हैं। लगभग एक जैसी संरचनाओं के बीच मैपिंग boilerplate पैदा करती है जो केवल देरी और बग जोड़ता है।
- आपको कई ऑब्जेक्ट के बीच एक वार्तालाप का समन्वय करना है जो उचित रूप से एक समन्वयक को जान सकते हैं; वह एक [मीडिएटर](../मीडिएटर/) है।
- एकीकरण अलग से deploy सर्विस के बीच एक messaging सिस्टम पार करता है। messaging रूप, [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) या [मैसेजिंग मैपर](../मैसेजिंग-मैपर/), उपयोग करें, जो डिलीवरी और फ़ॉर्मेट चिंताओं को भी संबोधित करते हैं।
- संबंध आपके डोमेन और आपके डेटाबेस के बीच है; एक हाथ से बने सामान्य mapper के बजाय विशेषीकृत [डेटा मैपर](../डेटा-मैपर/) या एक ORM उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई भी सबसिस्टम दूसरे पर या mapper पर निर्भर नहीं | mapper दोनों पर निर्भर है और किसी के भी बदलने पर बदलना होगा |
| अनुवाद नियम एक टेस्ट योग्य जगह में रहते हैं | चलाना अप्रत्यक्ष है, जो प्रवाह को ट्रेस करना कठिन बनाता है |
| सबसिस्टम स्वतंत्र रूप से बदले या विकसित किए जा सकते हैं | इवेंट-चालित mappers देरी और eventual consistency लाते हैं |
| हर सबसिस्टम अपनी शब्दावली में एक स्वच्छ मॉडल रखता है | अति-उपयोग करना आसान, कुछ भी अनुवाद न करने वाली मैपिंग परतें जोड़ते हुए |
| कई ट्रिगर सपोर्ट करता है: इवेंट, batch jobs, स्पष्ट कॉल | अगर कोई मालिक नहीं तो mapper में विफलताएँ अनदेखी रह सकती हैं |

केंद्रीय तनाव अलगाव बनाम अप्रत्यक्षता है। एक mapper हर सबसिस्टम को दूसरे को पूरी तरह अनदेखा करने की स्वतंत्रता देता है, जो तब मूल्यवान है जब टीमें, release चक्र, या विक्रेता भिन्न हों। लागत यह है कि किसी भी कोडबेस में कुछ भी आपको नहीं बताता कि mapper वहाँ है: गोदाम कोड का एक पाठक कोई संकेत नहीं पाएगा कि एक स्टॉक बदलाव प्रोडक्ट पेज अपडेट करता है। mapper को खोजना आसान बनाएँ (एक एकीकरण मॉड्यूल, स्पष्ट नामकरण, composition root में पंजीकरण) और उसे एक मालिक, metrics, और टेस्ट दें, वरना यह जो स्वतंत्रता ख़रीदता है वह रहस्य बन जाती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **mapper को दोनों सबसिस्टम के बाहर रखें।** इसे एक एकीकरण मॉड्यूल में रखें जो दोनों से import करता है; किसी भी सबसिस्टम में कुछ भी इससे import नहीं करना चाहिए।
- **पूरी तस्वीर पढ़ें, केवल इवेंट नहीं।** इवेंट क्रम से बाहर आ सकते हैं या गिर सकते हैं। वर्तमान स्टेट से फिर से गणित करना, जैसा `syncProduct` करता है, deltas लागू करने से अधिक मज़बूत है।
- **एक मिलान रास्ता दें।** उसी mapper के ज़रिए एक आवधिक पूर्ण sync वह सब ठीक करता है जो एक इवेंट-चालित रास्ते से छूट गया।
- **इसे idempotent बनाएँ।** एक ही बदलाव के लिए mapper को दो बार चलाना लक्ष्य को उसी स्टेट में छोड़ना चाहिए।
- **पत्राचार डेटा स्पष्ट रूप से संग्रहीत करें।** आइटम कोड से प्रोडक्ट ID जैसी आइडेंटिफ़ायर कड़ियाँ अक्सर अपनी टेबल और admin स्क्रीन की हक़दार हैं।
- **इसे अलगाव में टेस्ट करें।** दोनों पक्षों की नक़लें और अनुवादित आउटपुट पर assertions तेज़, केंद्रित टेस्ट देते हैं; wiring के लिए एक integration test जोड़ें।
- **द्विदिश मैपिंग पर नज़र रखें।** दो-तरफ़ा mappers को loop रोकथाम और परस्पर विरोधी बदलावों पर कौन सा पक्ष जीतता है इसके लिए एक नियम चाहिए।

## ज्ञात उपयोग

- Hibernate, Entity Framework, और TypeORM जैसे object-relational mapping टूल Data Mapper लागू करते हैं, इस पैटर्न का डेटाबेस रूप।
- Java के लिए MapStruct और .NET के लिए AutoMapper जैसी object-to-object मैपिंग लाइब्रेरी डोमेन ऑब्जेक्ट और DTOs या view models के बीच mappers जनरेट करती हैं।
- एकीकरण प्लेटफ़ॉर्म और enterprise service buses translators होस्ट करते हैं जो स्वतंत्र एप्लिकेशन के फ़ॉर्मेट के बीच मैप करते हैं, जैसा *Enterprise Integration Patterns* में वर्णित है।

## संबंधित पैटर्न

- [डेटा मैपर](../डेटा-मैपर/): वह विशेषीकरण जो इन-मेमोरी ऑब्जेक्ट और डेटाबेस टेबल के बीच मैप करता है।
- [गेटवे](../गेटवे/): क्लाइंट gateway को जानता है और कॉल करता है; एक mapper के साथ, कोई भी पक्ष नहीं जानता।
- [मीडिएटर](../मीडिएटर/): सहयोगी mediator को जानते हैं और उसके ज़रिए संवाद करते हैं; mapper के सबसिस्टम बेख़बर हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): सोर्स को बताए बिना एक mapper ट्रिगर करने का एक आम तरीका।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): इसका assembler डोमेन मॉडल और स्थानांतरण फ़ॉर्मेट के बीच एक mapper है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): messaging समकक्ष जो सिस्टम के बीच संदेश फ़ॉर्मेट बदलता है।
- [मैसेजिंग मैपर](../मैसेजिंग-मैपर/): डोमेन ऑब्जेक्ट को संदेशों में और से मैप करता है बिना किसी के दूसरे को जाने।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): bounded contexts के बीच एक बड़ी सीमा, अक्सर mappers और gateways से बनी।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 18, “Base Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Mapper”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, “Data Mapper”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, “Gateway”, martinfowler.com, 2021। gateway की mediator और adapter से तुलना करता है। <https://martinfowler.com/articles/gateway-pattern.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Messaging Mapper”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Mediator और Observer का स्रोत।
- MapStruct दस्तावेज़ीकरण। <https://mapstruct.org/>
