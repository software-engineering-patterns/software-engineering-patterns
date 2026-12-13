---
title: स्टोवपाइप सिस्टम
slug: स्टोवपाइप-सिस्टम
category: anti-patterns
kind: anti-pattern
summary: उपप्रणालियाँ तदर्थ, बिंदु-से-बिंदु connections के साथ एक समय में एक बनाई और एकीकृत की जाती हैं, इसलिए पूरा नाज़ुक, विस्तार करने में कठिन, और तर्क करने में असंभव है।
aliases:
  - स्टोवपाइप सिस्टम
  - चिमनी प्रणाली
  - तदर्थ एकीकरण
  - बिंदु-से-बिंदु स्पेगेटी
  - एकीकरण स्पेगेटी
  - Stovepipe System
  - Ad hoc integration
  - Point-to-point spaghetti
  - Integration spaghetti
tags:
  - architecture
  - integration
  - interoperability
  - coupling
related:
  - कैनोनिकल-डेटा-मॉडल
  - एंटी-करप्शन-लेयर
  - मैसेज-ब्रोकर
  - पब्लिश्ड-लैंग्वेज
  - ओपन-होस्ट-सर्विस
  - बिग-बॉल-ऑफ़-मड
  - वेंडर-लॉक-इन
  - डिस्ट्रिब्यूटेड-मोनोलिथ
---
# स्टोवपाइप सिस्टम

## सारांश

एक stovepipe सिस्टम उपप्रणालियों का एक समूह है जिनमें से हर एक एक उद्देश्य के लिए बनाई गई, फिर एक समय में एक connection जोड़ी गई, बिना साझा interfaces, बिना साझा शब्दावली, और इसके लिए बिना architecture के कि वे कैसे बात करती हैं। हर नया एकीकरण custom काम है: यहाँ एक bespoke file export, वहाँ एक सीधा database read, बीच में एक हाथ से लिखी mapping। परिणाम काम करता है, अधिकतर, लेकिन यह नाज़ुक और बदलने में महँगा है, और अगली उपप्रणाली जोड़ना पिछली जोड़ने से अधिक खर्च करता है।

यह शब्द एक ऊर्ध्वाधर pipe की छवि से आता है: हर उपप्रणाली एक लंबा, संकीर्ण स्तंभ है जो अपना काम करता है और अपने पड़ोसियों से कोई क्षैतिज connections नहीं सिवाय उनके जिन्हें किसी ने हाथ से काटा। Brown, Malveau, McCormick, और Mowbray ने *AntiPatterns* (1998) में इसे एक नामित anti-pattern बनाया, और [stovepipe systems पर Wikipedia लेख](https://en.wikipedia.org/wiki/Stovepipe_system) सरकारी और सैन्य ख़रीद में उसी उपयोग को खोजता है।

## अन्य नाम

लोग इसे “तदर्थ एकीकरण” (ad hoc integration), “बिंदु-से-बिंदु स्पेगेटी” (point-to-point spaghetti), या “एकीकरण स्पेगेटी” (integration spaghetti) के रूप में वर्णित करते हैं। Brown और अन्य एक बड़े संबंधी का भी वर्णन करते हैं, Stovepipe Enterprise, जहाँ पूरे विभाग असंगत सिस्टम बनाते हैं क्योंकि कोई संगठन में तकनीक चुनावों का समन्वय नहीं करता; उस संस्करण को अक्सर “स्वचालन के द्वीप” कहा जाता है, और इसका संगठनात्मक कारण एक [information silo](https://en.wikipedia.org/wiki/Information_silo) है। यह page सिस्टम स्तर को कवर करता है: एक product या platform जिसके आंतरिक भाग हाथ से एकीकृत हैं।

इसे दो पड़ोसियों से अलग रखें। एक [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/) में एक codebase के *अंदर* कोई पहचानने योग्य संरचना नहीं; एक stovepipe सिस्टम में पूरी तरह साफ़ उपप्रणालियाँ हो सकती हैं उनके *बीच* उलझे connections के साथ। एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) इतनी coupled सर्विसों का एक समूह है कि उन्हें एक साथ deploy करना होगा; एक stovepipe सिस्टम के भाग अक्सर स्वतंत्र रूप से deploy होते हैं, लेकिन हर एकीकरण एक-बार का है जो किसी भी छोर के बदलने पर टूटता है।

## लक्षण

- **एकीकरण diagram एक जाल है।** बिंदु-से-बिंदु जुड़ी *n* उपप्रणालियों के साथ, आपको *n(n-1)/2* connections तक की ज़रूरत हो सकती है। पाँच सिस्टम, दस एकीकरण; दस सिस्टम, पैंतालीस। diagram पर हर पंक्ति इसका अपना कोड, इसका अपना format, और इसका अपना विफलता मोड है।
- **एक ही अवधारणा के कई आकार हैं।** “ग्राहक” billing में `cust_no`, orders में `customerId`, और warehouse में `ACCOUNT_REF` है। हर एकीकरण इनमें से दो के बीच हाथ से map करता है, और mappings किनारे के मामलों के बारे में असहमत हैं।
- **एकीकरण जो कुछ हाथ में था उसका उपयोग करते हैं।** एक रात्रिकालीन CSV (comma-separated values) file, दूसरी टीम के database के विरुद्ध एक सीधी query, एक SOAP call, एक साझा folder। कोई घरेलू शैली नहीं क्योंकि किसी ने एक तय नहीं की।
- **छोटे बदलाव दूर टूटन पैदा करते हैं।** warehouse database में एक column का नाम बदलना finance में एक रिपोर्ट तोड़ता है जिसके बारे में कोई नहीं जानता था कि यह इसे पढ़ती है।
- **ज्ञान लोगों में रहता है।** केवल एक engineer समझता है कि orders billing तक कैसे पहुँचते हैं, और दस्तावेज़ीकरण तीन वर्ष पहले की एक whiteboard photo है।
- **“बस X को Y से जोड़ें” के अनुमान बड़े और अप्रत्याशित हैं।** हर नया एकीकरण दोनों छोरों की विचित्रताएँ फिर से खोजता है।
- **seams पर दोहराया तर्क।** सत्यापन, मुद्रा रूपांतरण, और पहचानकर्ता lookup कई एकीकरण scripts में लागू हैं, हर बार थोड़ा अलग।

## कारण

- **एकीकरण architecture के बिना क्रमिक delivery।** हर उपप्रणाली अपनी समय-सारणी पर दी गई, और एकीकरण को पूरे के लिए एक डिज़ाइन चिंता के बजाय हर project के अंत में एक कार्य के रूप में माना गया।
- **कोई साझा data model या interface मानक नहीं।** एक सहमत [canonical model](https://en.wikipedia.org/wiki/Canonical_model) या protocol के बिना, सिस्टमों का हर जोड़ा अपना ख़ुद का बातचीत करता है।
- **अलग टीमें, अलग budgets।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) के अनुसार, उन समूहों के स्वामित्व वाले सिस्टम जो समन्वय नहीं करते ऐसे interfaces के साथ समाप्त होते हैं जो भी समन्वय नहीं करते।
- **अधिग्रहण और पैकेज्ड software।** एक ख़रीदा product और एक अधिग्रहीत कंपनी का platform अपने models के साथ आते हैं, और उन्हें जोड़ने का सबसे तेज़ तरीका एक सीधा, custom पुल है।
- **अल्पकालिक प्रोत्साहन।** एक सीधा database read एक दोपहर लेता है। एक उचित interface एक डिज़ाइन समीक्षा लेता है। समय-सीमा दबाव में, दोपहर जीतती है, और ऋण चक्रवृद्धि होता है।
- **अमूर्तन की कमी।** Brown और अन्य लापता टुकड़े की पहचान एक architecture के रूप में करते हैं जो उपप्रणालियों में सामान्य, अमूर्त interfaces परिभाषित करता है, ताकि हर उपप्रणाली अपने आंतरिक भागों के बजाय एक ही प्रकार की सर्विस उजागर करे।

## परिणाम

- **बदलाव धीमा और जोखिम भरा है।** हर एकीकरण बिंदु एक अनुबंध है जिसे किसी ने नहीं लिखा। एक उपप्रणाली बदलने का मतलब पहले इसके सभी अनदेखे उपभोक्ताओं को खोजना है।
- **एकीकरण लागत सिस्टम से तेज़ बढ़ती है।** हर नई उपप्रणाली को कई मौजूदा से जोड़ना होगा, और हर connection custom काम है।
- **data गुणवत्ता प्रभावित होती है।** असंगत mappings का मतलब है कि एक ही ग्राहक के अलग जगहों पर अलग पते हैं, और reconciliation एक आवर्ती काम बन जाता है।
- **संचालन नाज़ुक हैं।** batch files देर से या आधी-लिखी आती हैं, सीधी queries tables को lock करती हैं, और विफलताएँ घंटों बाद कारण से दूर एक सिस्टम में सामने आती हैं।
- **प्रतिस्थापन बहुत कठिन है।** एक उपप्रणाली को सेवानिवृत्त करने का मतलब इसके हर bespoke एकीकरण को फिर से बनाना है। ऐसे ही एक stovepipe सिस्टम बिना किसी vendor के शामिल हुए [वेंडर लॉक-इन](../वेंडर-लॉक-इन/) में बदल जाता है।
- **बाहरी भागीदारों के साथ [interoperability](https://en.wikipedia.org/wiki/Interoperability) ख़राब है।** अगर आप अपने सिस्टमों को सुसंगत रूप से एकीकृत नहीं कर सकते, तो ग्राहकों या भागीदारों को एक साफ़ interface उजागर करने का मतलब एक और custom adapter बनाना है।

## उदाहरण

एक online retailer की तीन उपप्रणालियाँ हैं: एक order सर्विस, एक vendor से ख़रीदा billing सिस्टम, और वर्षों पहले आंतरिक रूप से बना एक warehouse सिस्टम। हर एकीकरण तब लिखा गया जब इसकी ज़रूरत थी।

```typescript
// Order service: its own model.
interface Order {
  orderId: string;
  customerId: string;
  lines: { sku: string; qty: number; priceCents: number }[];
  placedAt: Date;
}

// Integration 1: orders -> billing, hand-written CSV export dropped on a share.
export function exportOrdersForBilling(orders: Order[]): string {
  const rows = orders.flatMap((o) =>
    o.lines.map((l) =>
      // Billing wants dollars with two decimals and a "CUST-" prefix.
      [`CUST-${o.customerId}`, o.orderId, l.sku, l.qty, (l.priceCents / 100).toFixed(2)].join(","),
    ),
  );
  return ["cust_no,order_ref,item,quantity,amount", ...rows].join("\n");
}

// Integration 2: orders -> warehouse, direct insert into the warehouse database.
export async function pushOrderToWarehouse(db: SqlClient, order: Order): Promise<void> {
  for (const line of order.lines) {
    await db.query(
      "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
      // Warehouse item codes are upper case and padded to 12 characters.
      [order.customerId.padStart(10, "0"), order.orderId, line.sku.toUpperCase().padEnd(12), line.qty, order.placedAt],
    );
  }
}

// Integration 3: warehouse -> billing, a script that reads warehouse tables
// to bill for shipping, with its own copy of the identifier rules.
export async function billShipping(warehouseDb: SqlClient, billingApi: BillingApi): Promise<void> {
  const shipped = await warehouseDb.query<{ ACCOUNT_REF: string; ORD: string; WEIGHT_KG: number }>(
    "SELECT ACCOUNT_REF, ORD, WEIGHT_KG FROM SHIPMENTS WHERE BILLED = 'N'",
  );
  for (const s of shipped) {
    const custNo = `CUST-${s.ACCOUNT_REF.replace(/^0+/, "")}`;
    await billingApi.addCharge(custNo, s.ORD, "SHIPPING", s.WEIGHT_KG * 1.25);
    await warehouseDb.query("UPDATE SHIPMENTS SET BILLED = 'Y' WHERE ORD = ?", [s.ORD]);
  }
}

interface SqlClient {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface BillingApi {
  addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void>;
}
```

हर function छोटा है और जिस दिन लिखा गया उस दिन उचित था। साथ मिलकर वे एक stovepipe बनाते हैं:

- ग्राहक पहचान के तीन अलग encodings, दो जगहों पर दोहराए रूपांतरण नियमों के साथ। एक ग्राहक ID जो वैध रूप से शून्य से शुरू होती है एकीकरण 3 में `replace(/^0+/, "")` द्वारा चुपचाप दूषित होती है।
- warehouse का table layout अब दो अन्य सिस्टमों द्वारा उपयोग किया एक सार्वजनिक interface है, इसलिए warehouse टीम एक column का नाम नहीं बदल सकती।
- पैसा पथ के आधार पर cents, string-के-रूप-में-dollars, और float-के-रूप-में-dollars के रूप में चलता है।
- एक चौथी उपप्रणाली जोड़ना, मान लीजिए एक returns सर्विस, का मतलब सभी तीन के लिए एकीकरण लिखना है, हर एक इन नियमों की अपनी प्रति के साथ।

## रीफ़ैक्टर किया गया समाधान

इलाज वह architecture प्रस्तुत करना है जो लापता था: कुछ अच्छी तरह परिभाषित, साझा interfaces जो हर उपप्रणाली बोलती है, साथ में हर उपप्रणाली के किनारे पर अनुवाद। Brown और अन्य इसे उपप्रणालियों में सामान्य अमूर्त interfaces परिभाषित करने के रूप में ढालते हैं; एकीकरण साहित्य आपको ठोस उपकरण देता है। Hohpe और Woolf की *Enterprise Integration Patterns* एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) की अनुशंसा करती है ताकि हर सिस्टम हर दूसरे format के बजाय एक साझा format में एक बार अनुवाद करे, और एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) ताकि सिस्टम एक-दूसरे को बिंदु-से-बिंदु call करने के बजाय publish और subscribe करें। domain-driven design शब्दों में, हर उपप्रणाली एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) प्रदान करती है, और legacy या vendor सिस्टम एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के पीछे बैठते हैं।

```typescript
// The published language: one shape for each shared concept.
export interface CustomerRef { readonly id: string } // opaque, never reformatted
export interface Money { readonly amountMinor: number; readonly currency: "USD" | "EUR" }

export type IntegrationEvent =
  | { type: "order.placed"; orderId: string; customer: CustomerRef; lines: { sku: string; qty: number; price: Money }[]; at: string }
  | { type: "shipment.dispatched"; orderId: string; customer: CustomerRef; weightKg: number; at: string };

export interface EventBus {
  publish(event: IntegrationEvent): Promise<void>;
  subscribe<T extends IntegrationEvent["type"]>(
    type: T,
    handler: (event: Extract<IntegrationEvent, { type: T }>) => Promise<void>,
  ): void;
}

// Each legacy or vendor system gets exactly one translator at its edge.
export class WarehouseAdapter {
  constructor(private readonly db: SqlClient, private readonly bus: EventBus) {
    bus.subscribe("order.placed", (e) => this.createPickRequest(e));
  }

  private async createPickRequest(e: Extract<IntegrationEvent, { type: "order.placed" }>): Promise<void> {
    for (const line of e.lines) {
      await this.db.query(
        "INSERT INTO PICK_REQ (ACCOUNT_REF, ORD, ITEM_CODE, QTY, REQ_DATE) VALUES (?, ?, ?, ?, ?)",
        [toWarehouseAccount(e.customer), e.orderId, line.sku.toUpperCase().padEnd(12), line.qty, new Date(e.at)],
      );
    }
  }

  // Called by the warehouse's own dispatch job, which owns its tables.
  async onDispatched(row: { ORD: string; ACCOUNT_REF: string; WEIGHT_KG: number }): Promise<void> {
    await this.bus.publish({
      type: "shipment.dispatched",
      orderId: row.ORD,
      customer: fromWarehouseAccount(row.ACCOUNT_REF),
      weightKg: row.WEIGHT_KG,
      at: new Date().toISOString(),
    });
  }
}

// Identifier translation lives in one place per system, and is reversible.
const accountMap = new Map<string, string>(); // warehouse ref -> canonical id
function toWarehouseAccount(c: CustomerRef): string {
  const ref = c.id.padStart(10, "0");
  accountMap.set(ref, c.id);
  return ref;
}
function fromWarehouseAccount(ref: string): CustomerRef {
  const id = accountMap.get(ref);
  if (!id) throw new Error(`Unknown warehouse account ${ref}`);
  return { id };
}

export class BillingAdapter {
  constructor(private readonly api: BillingApi, bus: EventBus) {
    bus.subscribe("shipment.dispatched", async (e) => {
      const cents = Math.round(e.weightKg * 125);
      await this.api.addCharge(`CUST-${e.customer.id}`, e.orderId, "SHIPPING", cents / 100);
    });
  }
}

interface SqlClient { query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> }
interface BillingApi { addCharge(custNo: string, orderRef: string, kind: string, amountDollars: number): Promise<void> }
```

order सर्विस अब `order.placed` प्रकाशित करती है और warehouse या billing के बारे में कुछ नहीं जानती। हर vendor या legacy विचित्रता (zero padding, `CUST-` prefix, दशमलव के रूप में dollars) ठीक एक बार दिखती है, उस सिस्टम के adapter के अंदर। एक returns सर्विस उन घटनाओं की subscribe करके जुड़ती है जिनकी इसे ज़रूरत है और अपनी प्रकाशित करती है; यह तीन एकीकरणों के बजाय एक adapter लिखती है। production में, पहचानकर्ता map एक in-memory `Map` के बजाय एक स्थायी lookup table होगा।

आपको यह एक क़दम में करने की ज़रूरत नहीं। एक व्यावहारिक migration:

1. **एकीकरणों की सूची बनाएँ।** वास्तविक जाल बनाएँ, उन सीधे database reads सहित जिन्हें कोई स्वीकार नहीं करता।
2. **प्रकाशित भाषा परिभाषित करें** उन दो या तीन अवधारणाओं के लिए जो सबसे अधिक सीमाएँ पार करती हैं, आमतौर पर ग्राहक, order, और पैसा।
3. **एक उपप्रणाली को लपेटें** एक adapter के पीछे जो नई भाषा बोलता है, और एक [पैरेलल रन](../पैरेलल-रन/) का उपयोग करके पुराने और नए पथ साथ-साथ चलाएँ जब तक वे सहमत न हों।
4. **उपभोक्ताओं को एक-एक करके ले जाएँ** सीधी पहुँच से प्रकाशित interface पर, [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) दृष्टिकोण का उपयोग करते हुए।
5. **पिछले दरवाज़े बंद करें।** एक बार कुछ भी उनका उपयोग न करे तो cross-system database credentials रद्द करें।

एक stovepipe को एक “enterprise model” से बदलने से सावधान रहें जो इतना बड़ा और अमूर्त हो कि हर टीम इस पर लड़े। एक canonical model को वह कवर करना चाहिए जो सीमाएँ पार करता है, वह सब नहीं जो हर सिस्टम आंतरिक रूप से संग्रहीत करता है।

## कब उपयोग करें

एक बिंदु-से-बिंदु, तदर्थ connection कभी-कभी सही निर्णय है:

- **दो सिस्टम, एक एकीकरण, अधिक की कोई योजना नहीं।** जब डायग्राम पर केवल एक पंक्ति हो तो एकीकरण के लिए एक आर्किटेक्चर ओवरहेड है।
- **एक माइग्रेशन के दौरान एक अल्पकालिक पुल।** एक पुराने सिस्टम और इसके प्रतिस्थापन के बीच एक सीधा सिंक, हटाने के लिए निर्धारित, को एक कैनोनिकल मॉडल की ज़रूरत नहीं।
- **प्रोटोटाइप और अवधारणा के प्रमाण।** आप परीक्षण कर रहे हैं कि क्या एकीकरण मूल्यवान है, इसे टिकने के लिए नहीं बना रहे।
- **एक सिस्टम जो सेवानिवृत्त होने वाला है।** छह महीने जीने वाले एक सिस्टम के लिए साफ़ इंटरफ़ेस में निवेश बर्बादी है; इसके बजाय इसे सीमित करें।

## कब उपयोग न करें

- **जब तीन या अधिक सिस्टम एक ही अवधारणाएँ साझा करते हैं।** जाल द्विघात रूप से बढ़ता है, और अनुवाद तर्क दोहराने लगता है।
- **जब उपप्रणालियाँ अलग टीमों के स्वामित्व में हैं।** टीम सीमाओं के पार अप्रलेखित, तदर्थ अनुबंध चुपचाप टूटते हैं, और समन्वय बाधा बन जाता है।
- **जब आप उपप्रणालियों को जोड़ने, बदलने, या outsource करने की अपेक्षा करते हैं।** साफ़ interfaces वह हैं जो प्रतिस्थापन संभव बनाते हैं।
- **जब एकीकरण दूसरे सिस्टम के database को सीधे पढ़ता है।** यह निजी schemas को सार्वजनिक अनुबंधों में बदलता है। एक स्पष्ट interface के साथ [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) को प्राथमिकता दें।
- **जब data संगति ग्राहकों या auditors के लिए मायने रखती है।** कई एकीकरणों में असंगत mappings billing और reporting त्रुटियों का एक विश्वसनीय स्रोत हैं।

## संबंधित पैटर्न

- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): साझा format जो कई युग्मवार mappings को प्रति सिस्टम एक में समेटता है।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): बिंदु-से-बिंदु calls को एक केंद्रीय hub के ज़रिए publish और subscribe से बदलता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक legacy या vendor उपप्रणाली के model को बाक़ी से अलग करता है।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) और [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): एक साझा, प्रलेखित एकीकरण interface के लिए domain-driven design नाम।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): संरचना की वही कमी, सिस्टमों के बीच के बजाय एक codebase के अंदर।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): सर्विसें जो अलग दिखती हैं लेकिन स्वतंत्र रूप से नहीं बदल सकतीं, उसी coupling का एक आधुनिक रूप।
- [वेंडर लॉक-इन](../वेंडर-लॉक-इन/): एक vendor के मालिकाना interfaces के विरुद्ध stovepipe एकीकरण lock-in होने के मुख्य तरीकों में से एक हैं।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): क्रमिक निकास मार्ग।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Stovepipe System और Stovepipe Enterprise के लिए मूल प्रविष्टियाँ।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe और Bobby Woolf, “Canonical Data Model”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Context maps, Open Host Service, Published Language, और Anti-Corruption Layer।
- Microsoft, “Anti-corruption Layer pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Martin Fowler, “StranglerFigApplication”, martinfowler.com। <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Martin Fowler, “ConwaysLaw”, martinfowler.com। <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, “Stovepipe system”। <https://en.wikipedia.org/wiki/Stovepipe_system>
- Wikipedia, “Enterprise application integration”। <https://en.wikipedia.org/wiki/Enterprise_application_integration>
