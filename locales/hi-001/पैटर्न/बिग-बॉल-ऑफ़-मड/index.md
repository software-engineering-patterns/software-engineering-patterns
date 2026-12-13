---
title: बिग बॉल ऑफ़ मड
slug: बिग-बॉल-ऑफ़-मड
category: anti-patterns
kind: anti-pattern
summary: कोई पहचानने योग्य architecture के बिना एक सिस्टम, जहाँ हर हिस्सा हर दूसरे हिस्से में पहुँचता है और संरचना केवल संयोग से मौजूद है।
aliases:
  - मिट्टी का बड़ा गोला
  - कीचड़ का गोला
  - झुग्गी बस्ती
  - स्पेगेटी आर्किटेक्चर
  - Big Ball of Mud
  - Shantytown
  - Spaghetti architecture
tags:
  - architecture
  - modularity
  - coupling
  - technical-debt
  - legacy-code
related:
  - स्पैगेटी-कोड
  - गॉड-ऑब्जेक्ट
  - लावा-फ़्लो
  - मॉड्यूलर-मोनोलिथ
  - लेयर्ड-आर्किटेक्चर
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - बाउंडेड-कॉन्टेक्स्ट
  - डिस्ट्रिब्यूटेड-मोनोलिथ
---
# बिग बॉल ऑफ़ मड

## सारांश

मिट्टी का बड़ा गोला एक ऐसा सिस्टम है जिसका architecture आप नहीं बना सकते, क्योंकि कोई है ही नहीं। modules tables, globals, और निजी helpers स्वतंत्र रूप से साझा करते हैं; निर्भरताएँ हर दिशा में चलती हैं; और सिस्टम का एकमात्र विश्वसनीय नक़्शा उन लोगों के दिमाग़ में रहता है जो सबसे लंबे समय से वहाँ हैं। Brian Foote और Joseph Yoder ने 1997 में इसे नाम दिया और असहज रूप से देखा कि यह शायद काम करने वाले software में सबसे सामान्य architecture है।

## अन्य नाम

Foote और Yoder उसी विचार के लिए “झुग्गी बस्ती” (shantytown) उपयोग करते हैं: जल्दी में, जो कुछ हाथ में था उससे, ऐसे लोगों द्वारा बनाया आवास जिनकी आज रात के आश्रय से आगे कोई योजना नहीं। आप “स्पेगेटी आर्किटेक्चर” (spaghetti architecture), “मोनोलिथ” (एक आह के साथ कहा, और जानबूझकर डिज़ाइन किए [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) से भ्रमित न हों), या बस product का नाम भी सुनेंगे।

## लक्षण

मिट्टी का गोला एक पूरे-सिस्टम का गुण है, इसलिए लक्षण इसमें दिखते हैं कि सिस्टम कैसे बदला जाता है और उसके बारे में कैसे बात की जाती है, किसी एक file में नहीं:

- **कोई architecture नहीं बना सकता।** तीन वरिष्ठ engineers से एक box-और-तीर diagram माँगें और आपको तीन अलग चित्र मिलते हैं, हर एक में “core” label वाला एक box जिसकी ओर सब कुछ इंगित करता है।
- **निर्भरताएँ हर दिशा में चलती हैं।** billing orders को import करता है, orders inventory को import करता है, inventory billing को import करता है। चक्र सामान्य हैं। किसी भी module को हटाना एक दर्जन असंबंधित जगहों पर compilation तोड़ता है।
- **बिना स्वामी के साझा data।** हर module उन्हीं database tables को पढ़ता और लिखता है। reporting के लिए जोड़ा एक column checkout का व्यवहार बदलता है क्योंकि दोनों संयोग से एक ही पंक्ति उपयोग करते हैं।
- **एकीकरण तंत्र के रूप में global स्थिति।** modules स्पष्ट interfaces के बजाय परिवर्तनशील singletons, environment flags, और साझा caches के ज़रिए बात करते हैं।
- **बदलाव अप्रत्याशित रूप से फैलते हैं।** एक छोटे feature को कई जगहों पर संपादन चाहिए, सिस्टम पैमाने पर [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) गंध, और आपको अंतिम जगह केवल तब मिलती है जब production टूटता है।
- **थोड़े अलग नियमों वाली दोहराई अवधारणाएँ।** चार functions हैं जो एक order का कुल गणना करते हैं, और वे छूटों के बारे में असहमत हैं।
- **शिष्यता द्वारा onboarding।** नए कर्मचारी कोड या docs से सिस्टम नहीं सीख सकते; वे महीनों तक किसी के साथ छाया बनकर इसे सीखते हैं।
- **डर-संचालित विकास।** engineers पुराने कोड को बदलने के बजाय उसके बगल में एक नई शाखा जोड़ना पसंद करते हैं, क्योंकि कोई नहीं जानता कि और क्या इस पर निर्भर है।

## कारण

Foote और Yoder ने सावधानी से कहा कि मिट्टी केवल बुरे engineers का उत्पाद नहीं है। यह उन बलों का स्वाभाविक परिणाम है जिन्हें हर project महसूस करता है: समय, लागत, अनुभव, कौशल, दृश्यता, जटिलता, बदलाव, और पैमाना। उनमें से कुछ बल अधिकांश नुकसान करते हैं:

- **फेंकने योग्य कोड जो फेंका नहीं गया।** एक prototype या एक त्वरित script अपना मूल्य सिद्ध करती है, users पाती है, और नींव बन जाती है। इसमें कुछ भी भार उठाने के लिए डिज़ाइन नहीं किया गया था।
- **प्रबंधन के बिना टुकड़ों में वृद्धि।** सिस्टम एक समय में एक feature बढ़ते हैं। हर feature वहाँ आता है जहाँ इसे ज़रूरी कोड पहले से रहता था। किसी के समय-समय पर पूरे को फिर से आकार दिए बिना, आकार इतिहास का एक संयोग बन जाता है। [Lehman's laws of software evolution](https://en.wikipedia.org/wiki/Lehman%27s_laws_of_software_evolution) ठीक यही भविष्यवाणी करते हैं: एक विकसित होते program की जटिलता तब तक बढ़ती है जब तक इसे घटाने का काम न किया जाए।
- **architecture इसके लिए भुगतान करने वालों के लिए अदृश्य है।** एक ग्राहक features देखता है, module सीमाएँ नहीं। समय-सीमा दबाव में, वह काम जो कोई नहीं देख सकता सबसे पहले जाता है, और [technical debt](https://en.wikipedia.org/wiki/Technical_debt) चक्रवृद्धि होता है।
- **कर्मचारी बदलाव।** जो लोग जानते थे कि एक सीमा क्यों मौजूद थी वे चले जाते हैं, और अगला व्यक्ति इसे पार करता है क्योंकि कुछ भी उन्हें नहीं रोकता।
- **अस्पष्ट domain भाषा।** जब टीम ने कभी सहमति नहीं की कि एक “account” या एक “order” क्या है, तो एक रेखा खींचने की कोई सैद्धांतिक जगह नहीं, इसलिए कोई रेखा नहीं खींची जाती।
- **संगठनात्मक संरचना।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) के अनुसार, एक सिस्टम उसे बनाने वाले संगठन की संचार संरचना को प्रतिबिंबित करता है। अगर हर कोई हर चीज़ पर काम करता है, तो कोड वही दर्शाएगा।

## परिणाम

- **बदलाव हर तिमाही धीमा होता है।** Fowler की Design Stamina Hypothesis वक्र को पकड़ती है: अच्छे आंतरिक डिज़ाइन के बिना एक सिस्टम शुरू में बनाने में तेज़ हो सकता है, लेकिन हर नए feature की लागत तब तक बढ़ती रहती है जब तक टीम अपना अधिकांश समय कोड के आसपास काम करने में नहीं बिताती।
- **जोखिम का अनुमान लगाना कठिन है।** क्योंकि कुछ भी अलग नहीं है, आप एक बदलाव के विस्फोट दायरे के बारे में तर्क नहीं कर सकते। हर release एक जुआ है, इसलिए टीमें कम बार release करती हैं, जो हर release को बड़ा और जोखिम भरा बनाता है।
- **परीक्षण महँगा है।** modules के बीच seams के बिना, एकमात्र विश्वसनीय परीक्षण शुरू-से-अंत हैं, और वे धीमे और नाज़ुक हैं।
- **ज्ञान कुछ लोगों में केंद्रित होता है।** वे लोग बाधाएँ और विफलता के एकल बिंदु बन जाते हैं।
- **टीम बढ़ाना output नहीं बढ़ाता।** developers जोड़ना merge conflicts और समन्वय जोड़ता है, क्योंकि हर कोई एक ही उलझन संपादित कर रहा है।
- **फिर से लेखन लुभावने दिखते हैं और आमतौर पर विफल होते हैं।** मिट्टी में वर्षों के अप्रलेखित व्यावसायिक नियम हैं। एक [बिग बैंग रीराइट](../बिग-बैंग-रीराइट/) को उन सभी को फिर से खोजना होगा जबकि पुराना सिस्टम इसके नीचे बदलता रहता है।

यह नाम देने लायक है कि मिट्टी का बड़ा गोला इस सूची में अपने पड़ोसियों से कैसे भिन्न है। [स्पैगेटी कोड](../स्पैगेटी-कोड/) एक function या module के अंदर उलझा नियंत्रण प्रवाह है; मिट्टी का गोला modules के बीच उलझी निर्भरताएँ है, और इसमें आमतौर पर भरपूर spaghetti होती है। एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) एक class है जो ज़िम्मेदारी जमा करती है; यह अक्सर मिट्टी का घना केंद्र होता है। एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) वह है जो आपको मिलता है अगर आप coupling ठीक किए बिना मिट्टी के गोले को सर्विसों में बाँटते हैं: वही उलझन, अब network calls के साथ।

## उदाहरण

यहाँ एक online store के backend का एक टुकड़ा है। तीन folders मौजूद हैं (`orders`, `inventory`, `billing`), जो संरचना जैसा दिखता है, लेकिन folders सजावटी हैं: हर एक दूसरों के data और आंतरिक भागों में पहुँचता है।

```typescript
// shared/db.ts: imported by every module
export declare const db: {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};
export const globals = { currentUserId: "", freeShippingPromo: false, lastOrderId: "" };

// inventory/stock.ts
import { db, globals } from "../shared/db";
import { recalculateOrderTotal } from "../orders/checkout"; // cycle

export const stockCache = new Map<string, number>();

export async function reserveStock(sku: string, qty: number): Promise<void> {
  await db.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]);
  stockCache.set(sku, (stockCache.get(sku) ?? 0) - qty);
  // A backorder changes the price, so inventory "helps" by fixing the order.
  if ((stockCache.get(sku) ?? 0) < 0) await recalculateOrderTotal(globals.lastOrderId);
}

// orders/checkout.ts
import { db, globals } from "../shared/db";
import { reserveStock, stockCache } from "../inventory/stock";
import { issueInvoice } from "../billing/invoices";

export async function checkout(cartId: string): Promise<string> {
  const [cart] = await db.query<{ id: string; items_json: string }>(
    "SELECT id, items_json FROM carts WHERE id = $1", [cartId]);
  const items: { sku: string; qty: number }[] = JSON.parse(cart.items_json);

  const orderId = crypto.randomUUID();
  globals.lastOrderId = orderId; // read later by inventory and billing
  await db.query("INSERT INTO orders (id, user_id, status) VALUES ($1, $2, 'new')",
    [orderId, globals.currentUserId]);

  for (const item of items) {
    if (!stockCache.has(item.sku)) {
      // Reads inventory's table directly because the cache was cold once in 2021.
      const [row] = await db.query<{ stock: number }>("SELECT stock FROM products WHERE sku = $1", [item.sku]);
      stockCache.set(item.sku, row.stock);
    }
    await reserveStock(item.sku, item.qty);
  }
  await recalculateOrderTotal(orderId);
  await issueInvoice(); // which order? the one in globals, hopefully
  return orderId;
}

export async function recalculateOrderTotal(orderId: string): Promise<void> {
  const shipping = globals.freeShippingPromo ? 0 : 499;
  await db.query(
    "UPDATE orders SET total_cents = (SELECT SUM(price_cents * qty) FROM order_lines WHERE order_id = $1) + $2 WHERE id = $1",
    [orderId, shipping]);
}

// billing/invoices.ts
import { db, globals } from "../shared/db";

export async function issueInvoice(): Promise<void> {
  const [order] = await db.query<{ id: string; total_cents: number }>(
    "SELECT id, total_cents FROM orders WHERE id = $1", [globals.lastOrderId]);
  // Billing also flips order status, because that was the quickest place to add it.
  await db.query("UPDATE orders SET status = 'invoiced' WHERE id = $1", [order.id]);
  await db.query("INSERT INTO invoices (order_id, amount_cents) VALUES ($1, $2)", [order.id, order.total_cents]);
}
```

इनमें से कोई भी पंक्ति अपने आप में अपमानजनक नहीं है। हर एक एक समझदार स्थानीय सुधार था। साथ मिलकर वे एक ऐसा सिस्टम उत्पन्न करते हैं जहाँ दो समवर्ती checkouts `globals.lastOrderId` के ज़रिए ग़लत order का invoice बना सकते हैं, जहाँ inventory और orders एक-दूसरे के बिना load या परीक्षित नहीं हो सकते, और जहाँ तीन modules `orders.status` column के स्वामी हैं। पूछें “एक order का कुल बदलने की अनुमति किसे है?” और ईमानदार उत्तर है “किसी को भी”।

## रीफ़ैक्टर किया गया समाधान

आप मिट्टी के गोले को एक फिर से लेखन से ठीक नहीं करते। आप इसे वैसे ठीक करते हैं जैसा Foote और Yoder सुझाते हैं: इसे काम करते रखें, सबसे बुरी गंदगी को एक interface के पीछे साफ़ करें, और टुकड़े-टुकड़े संरचना बढ़ाएँ। लक्ष्य आमतौर पर एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) है: एक deploy करने योग्य, ऐसे modules के साथ जो अपने data के स्वामी हैं और केवल प्रकाशित interfaces के ज़रिए बात करते हैं।

```typescript
// inventory/index.ts: the only file other modules may import
export interface Inventory {
  reserve(orderId: string, lines: ReadonlyArray<{ sku: string; qty: number }>): Promise<"reserved" | "backordered">;
}

// billing/index.ts
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number }
export interface Billing {
  onOrderPlaced(event: OrderPlaced): Promise<void>;
}

// orders/checkout.ts: orders owns the orders tables and nothing else
import type { Inventory } from "../inventory";
import type { OrderPlaced } from "../billing";

export interface OrderStore {
  loadCart(cartId: string): Promise<{ customerId: string; lines: { sku: string; qty: number; priceCents: number }[] }>;
  saveOrder(order: { id: string; customerId: string; totalCents: number; status: "placed" | "backordered" }): Promise<void>;
}

export class CheckoutService {
  constructor(
    private readonly store: OrderStore,
    private readonly inventory: Inventory,
    private readonly publish: (event: OrderPlaced) => Promise<void>,
  ) {}

  async checkout(cartId: string, freeShipping: boolean): Promise<string> {
    const cart = await this.store.loadCart(cartId);
    const orderId = crypto.randomUUID();
    const subtotal = cart.lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const totalCents = subtotal + (freeShipping ? 0 : 499);

    const reservation = await this.inventory.reserve(orderId, cart.lines);
    const status = reservation === "reserved" ? "placed" : "backordered";
    await this.store.saveOrder({ id: orderId, customerId: cart.customerId, totalCents, status });
    await this.publish({ orderId, customerId: cart.customerId, totalCents });
    return orderId;
  }
}

// architecture/boundaries.ts: run in CI so the structure stays real
const allowed: Record<string, readonly string[]> = {
  orders: ["inventory", "billing", "shared"],
  inventory: ["shared"],
  billing: ["shared"],
  shared: [],
};

export function boundaryViolations(imports: ReadonlyArray<{ from: string; to: string; path: string }>): string[] {
  return imports
    .filter(({ from, to, path }) =>
      from !== to && (!allowed[from]?.includes(to) || !/^\.\.\/[a-z]+(\/index)?$/.test(path)))
    .map(({ from, to, path }) => `${from} -> ${to} via "${path}"`);
}

// Usage in a test, fed by whatever import graph tool you already run:
console.assert(boundaryViolations([{ from: "inventory", to: "orders", path: "../orders/checkout" }]).length === 1);
```

जो बदला वह कोड की मात्रा नहीं बल्कि ज्ञान की दिशा है। orders एक interface के ज़रिए inventory से एक प्रश्न पूछता है और एक उत्तर सीखता है; यह अब products table में नहीं लिखता। billing एक `OrderPlaced` घटना पर प्रतिक्रिया करता है और अपनी स्थिति का स्वामी है, इसलिए orders को अब यह जानने की ज़रूरत नहीं कि billing मौजूद है। प्रति-अनुरोध data `globals` के बजाय parameters के रूप में यात्रा करता है। और सीमा जाँच architecture को एक diagram से कुछ ऐसा बनाती है जिसे build लागू करता है, जो architecture का एकमात्र प्रकार है जो कर्मचारी बदलाव से बचता है।

वास्तविक सिस्टमों के लिए एक व्यावहारिक क्रम:

1. **पहले स्थिर करें।** सबसे जोखिम भरे प्रवाहों को [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) suites में लपेटें ताकि आप व्यवहार बदले बिना संरचना बदल सकें।
2. **domains का नाम दें।** एक [इवेंट स्टॉर्मिंग](../इवेंट-स्टॉर्मिंग/) सत्र या समान चलाएँ, और [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) सीमाओं और उनकी शब्दावली पर सहमत हों।
3. **एक सीमा चुनें और इसे वास्तविक बनाएँ।** module को एक index file दें, इसकी tables को इसके स्वामित्व में ले जाएँ, और अन्य modules को interface के ज़रिए route करें। import जाँच जोड़ें ताकि यह पीछे न जा सके।
4. **बाक़ी को कालीन के नीचे झाड़ें, जानबूझकर।** Foote और Yoder का “Sweeping It Under the Rug” का मतलब है सबसे बुरे क्षेत्र के सामने एक facade रखना ताकि गंदगी फैलना बंद हो, इसे साफ़ करने से पहले भी।
5. **नए features मिट्टी के बाहर बढ़ाएँ।** [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) दृष्टिकोण या [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) उपयोग करें ताकि नया कोड संरचित modules में आए और callers के हटने पर पुराना कोड सेवानिवृत्त हो।
6. **एक प्रबंधक रखें।** किसी को समय के साथ सिस्टम के आकार का स्वामी होना चाहिए, वरना टुकड़ों में वृद्धि फिर से मिट्टी उत्पन्न करेगी।

सीधे microservices पर कूदने की इच्छा का विरोध करें। पहले data स्वामित्व अलग किए बिना मिट्टी के गोले को सर्विसों में बाँटना आपको एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) देता है, सारे coupling के साथ और in-process debugging के बिना।

## कब उपयोग करें

मिट्टी का गोला कभी लक्ष्य करने की चीज़ नहीं है, लेकिन कुछ मिट्टी सहन करना अक्सर सही निर्णय है:

- **फेंकने योग्य प्रोटोटाइप और स्पाइक।** अगर कोड एक प्रश्न का उत्तर देने के लिए मौजूद है और हटा दिया जाएगा, तो संरचना व्यर्थ प्रयास है। फ़ूट और योडर का “फेंकने योग्य कोड” एक वैध पैटर्न है, जब तक आप वास्तव में इसे फेंक दें।
- **प्रारंभिक उत्पाद खोज।** जब आप अभी नहीं जानते कि डोमेन क्या है, समय से पहले की सीमाएँ अक्सर ग़लत सीमाएँ होती हैं। एक छोटा, गंदा कोडबेस जिसे एक या दो लोग पूरी तरह समझते हैं एक ग़लत तरीके से मॉड्यूलर किए से सस्ता हो सकता है।
- **जीवन के अंत के निकट सिस्टम।** अगर एक सिस्टम महीनों के भीतर सेवानिवृत्त होगा, तो पुनर्गठन के बजाय नियंत्रण और निगरानी में निवेश करें।
- **छोटे आंतरिक उपकरण।** एक टीम द्वारा उपयोग की कुछ सौ पंक्तियों को शायद ही कभी स्पष्ट मॉड्यूल सीमाओं की ज़रूरत होती है।

## कब उपयोग न करें

- **जब codebase में एक से अधिक टीम काम करती है।** सीमाओं के बिना, टीमें लगातार एक-दूसरे के पैरों पर क़दम रखती हैं और कोई किसी चीज़ का स्वामी नहीं हो सकता।
- **जब सिस्टम के वर्षों तक जीवित रहने की अपेक्षा है।** हर बदलाव की लागत बढ़ती रहती है, और बाद में संरचना प्रस्तुत करने की लागत भी।
- **जब सटीकता गति से अधिक मायने रखती है।** भुगतान, चिकित्सा data, और कुछ भी विनियमित को यह तर्क करने की क्षमता चाहिए कि कौन क्या बदल सकता है।
- **जब आप सर्विसें निकालने की योजना बनाते हैं।** स्पष्ट in-process सीमाएँ एक स्वस्थ सर्विस विभाजन की पूर्वापेक्षा हैं, उप-उत्पाद नहीं।
- **जब prototype के ग्राहक हैं।** वह क्षण है जब फेंकने योग्य कोड फेंकने योग्य नहीं रहता, और इसे फिर से आकार देना शुरू करने का क्षण।

## संबंधित पैटर्न

- [स्पैगेटी कोड](../स्पैगेटी-कोड/): कोड इकाइयों के अंदर उलझा नियंत्रण प्रवाह; मिट्टी का गोला modules और data के स्तर पर वही अव्यवस्था है।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): एक class जो सब कुछ केंद्रीकृत करती है, अक्सर मिट्टी के केंद्र में पाई जाती है।
- [लावा फ़्लो](../लावा-फ़्लो/): कठोर, अस्पष्ट कोड जिसे कोई हटाने की हिम्मत नहीं करता, उन तलछटों में से एक जिनसे मिट्टी का गोला बना है।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): मिट्टी से बाहर खोदते समय सबसे सामान्य स्वस्थ लक्ष्य।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): जब कोई न हो तब लागू करने के लिए एक सरल, व्यापक रूप से समझी संरचना।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): वृद्धिशील प्रतिस्थापन रणनीति जो एक जोखिम भरे फिर से लेखन से बचती है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): यह तय करने का domain-driven तरीका कि module सीमाएँ कहाँ होनी चाहिए।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): मिट्टी को पहले सुलझाए बिना सर्विसों में बाँटने का परिणाम।

## संदर्भ और आगे पढ़ने के लिए

- Brian Foote और Joseph Yoder, “Big Ball of Mud”, Fourth Conference on Pattern Languages of Programs (PLoP '97), 1997; बाद में *Pattern Languages of Program Design 4*, Addison-Wesley, 2000 में प्रकाशित। मूल पेपर, Throwaway Code, Piecemeal Growth, Keep It Working, Shearing Layers, Sweeping It Under the Rug, और Reconstruction सहित। <https://www.laputan.org/mud/>
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। architecture-स्तरीय anti-patterns जो अक्सर मिट्टी के साथ आते हैं। <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, “Design Stamina Hypothesis”, martinfowler.com, 2007। <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Martin Fowler, “Strangler Fig Application”, martinfowler.com। <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। उस कोड में seams और परीक्षण जोड़ने की तकनीकें जिसमें दोनों नहीं हैं।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। एक मौजूदा सिस्टम में सीमाएँ खींचने के लिए bounded contexts और context maps।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। निर्भरताओं और अस्पष्टता के संचय के रूप में जटिलता पर।
- Meir M. Lehman, “Programs, Life Cycles, and Laws of Software Evolution”, *Proceedings of the IEEE*, 1980। “जटिलता तब तक बढ़ती है जब तक इसे घटाने का काम न किया जाए” का अनुभवजन्य आधार।
- Wikipedia, “Anti-pattern”। <https://en.wikipedia.org/wiki/Anti-pattern>
