---
title: गॉड ऑब्जेक्ट
slug: गॉड-ऑब्जेक्ट
category: anti-patterns
kind: anti-pattern
summary: एक class बहुत अधिक जानती है और बहुत अधिक करती है, इसलिए सिस्टम में हर बदलाव को इससे होकर गुज़रना पड़ता है।
aliases:
  - गॉड ऑब्जेक्ट
  - सर्वज्ञ वस्तु
  - द ब्लॉब
  - गॉड क्लास
  - विनेबागो
  - God Object
  - The Blob
  - God Class
  - Winnebago
tags:
  - object-oriented-design
  - cohesion
  - coupling
  - maintainability
  - refactoring
related:
  - बड़ी-क्लास
  - क्लास-निकालें
  - एकल-उत्तरदायित्व-सिद्धांत
  - हाई-कोहेज़न
  - लो-कपलिंग
  - डाइवर्जेंट-चेंज
  - बिग-बॉल-ऑफ़-मड
  - एनीमिक-डोमेन-मॉडल
---
# गॉड ऑब्जेक्ट

## सारांश

एक god object एक अकेली class है जिसने एक सिस्टम का अधिकांश data और व्यवहार इकट्ठा कर लिया है, जबकि इसके आसपास की classes निष्क्रिय data धारकों या पतले helpers में सिकुड़ जाती हैं। यह हर table जानती है, हर सर्विस से बात करती है, और हर व्यावसायिक नियम रखती है, इसलिए लगभग कोई भी feature अनुरोध “और फिर हम OrderManager बदलते हैं” पर समाप्त होता है। परिणाम एक ऐसी class है जिसे कोई पूरी तरह नहीं समझता, जिसे हर टीम एक साथ संपादित करती है, और जिसका परीक्षण करना या सुरक्षित रूप से बदलना बहुत कठिन है।

## अन्य नाम

द ब्लॉब (The Blob), *AntiPatterns* (1998) में Brown, Malveau, McCormick, और Mowbray द्वारा उपयोग किया नाम। गॉड क्लास (God Class) metrics साहित्य में सामान्य नाम है, जहाँ Lanza और Marinescu इसके लिए पहचान नियम परिभाषित करते हैं। Brown और अन्य “विनेबागो” (Winnebago) का भी एक वैकल्पिक नाम के रूप में उल्लेख करते हैं। रोज़मर्रा की बोली में आप “manager class”, “वह util class जिसने codebase खा लिया”, या बस उस class का नाम सुनेंगे जिसे खोलने से हर कोई डरता है।

## लक्षण

आप आमतौर पर बिना किसी tooling के एक god object पहचान सकते हैं, लेकिन संकेतों को नाम देना लायक है ताकि एक टीम उन पर सहमत हो सके:

- **अपने पड़ोसियों से बहुत अनुपात से बाहर आकार।** मुट्ठी भर वाली classes के बगल में हज़ारों पंक्तियों और दर्जनों public methods वाली एक class। यह [बड़ी क्लास](../बड़ी-क्लास/) code smell से ओवरलैप करता है, जो अक्सर पहला दृश्य लक्षण है।
- **एक अस्पष्ट, सर्वव्यापी नाम।** `Manager`, `Controller`, `System`, `Engine`, `Processor`, `Service`, या application का अपना नाम। अगर आप इसकी ज़िम्मेदारी “और” के बिना एक वाक्य में नहीं बता सकते, तो इसकी कई हैं।
- **कम [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science))।** fields के समूह methods के समूहों द्वारा उपयोग किए जाते हैं जो कभी दूसरे समूहों को नहीं छूते। pricing methods tax table उपयोग करते हैं; shipping methods carrier client उपयोग करते हैं; कोई दोनों उपयोग नहीं करता।
- **उच्च fan-in और fan-out।** कई classes इस पर निर्भर हैं, और यह कई classes पर निर्भर है: database, mailer, payment gateway, logger, feature flags। metric शब्दों में, बाक़ी सिस्टम से इसका [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) चरम है।
- **इसकी परिक्रमा करती data classes।** अन्य “objects” getters और setters के थैले हैं। god object उनमें पहुँचता है, चीज़ें गणना करता है, और परिणाम वापस लिखता है, एक pattern जिसे Riel god class समस्या का एक व्यवहारिक रूप कहते हैं।
- **एक file में केंद्रित merge conflicts।** version-control इतिहास लगभग हर pull request में, हर टीम से, एक ही file दिखाता है। यह पूर्ण पैमाने पर [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) smell है।
- **परीक्षण जिन्हें पूरी दुनिया चाहिए।** एक instance बनाने के लिए एक database connection, एक SMTP (Simple Mail Transfer Protocol) client, एक घड़ी, और एक configuration object चाहिए, इसलिए class का अधिकतर शुरू-से-अंत परीक्षण होता है या बिल्कुल नहीं।

## कारण

कोई god object लिखने के लिए निकलता नहीं। यह एक समय में एक उचित निर्णय से बढ़ता है:

- **object के कपड़ों में procedural सोच।** Brown और अन्य Blob को procedural डिज़ाइन के आदी developers तक खोजते हैं जो “main program” एक class में और data दूसरों में रखते हैं। Riel के heuristics उसी विफलता का नाम देते हैं: एक controller class और कई data classes वाला डिज़ाइन object-oriented पोशाक पहने procedural डिज़ाइन है।
- **न्यूनतम प्रतिरोध का मार्ग।** जिस class के पास पहले से database handle, logged-in user, और config है वह अगला method जोड़ने की सबसे आसान जगह है। हर जोड़ छोटा और स्थानीय रूप से समझदार है।
- **डिज़ाइन के लिए कोई समय budget नहीं।** समय-सीमा दबाव में, मौजूदा class में एक method जोड़ना दस मिनट लेता है; सही घर खोजना या बनाना एक घंटा और एक चर्चा लेता है। shortcut [technical debt](https://en.wikipedia.org/wiki/Technical_debt) के रूप में जमा होता है।
- **अस्पष्ट domain सीमाएँ।** जब टीम ने domain में अवधारणाओं (pricing, fulfillment, ग्राहक सूचना) का नाम नहीं दिया है, तो कोड के जाने के लिए कहीं और नहीं है।
- **class का स्वयं डर।** एक बार class बड़ी और ख़राब परीक्षित हो, लोग इसे पुनर्गठित करने से बचते हैं और केवल इसमें जोड़ते हैं, जो इसे बड़ा और डरावना बनाता है।
- **framework परिपाटियों को ग़लत पढ़ना।** “Fat model, skinny controller” या प्रति feature एक अकेली application सर्विस एक अकेले model या सर्विस में बदल सकती है जो सब कुछ की स्वामी है।

## परिणाम

- **हर बदलाव जोखिम भरा है।** क्योंकि class असंबंधित features द्वारा उपयोग की साझा परिवर्तनशील स्थिति रखती है, refunds का एक सुधार invoicing तोड़ सकता है। किसी भी संपादन का विस्फोट दायरा पूरी class है।
- **समझने की लागत ऊँची है।** एक व्यवहार बदलने के लिए आपको कई असंबंधित व्यवहारों का कोड पढ़ना और समझना होगा, क्योंकि वे fields और निजी helpers साझा करते हैं।
- **परीक्षण धीमा और उथला है।** unit परीक्षणों को विस्तृत सेटअप चाहिए या पूरी तरह छोड़ दिए जाते हैं। coverage ठीक दिखता है जबकि किनारे के मामले अभ्यास नहीं होते।
- **पुन: उपयोग असंभव है।** आप email client और ORM (object-relational mapping) session साथ लाए बिना tax गणना को दूसरी सर्विस में नहीं ले जा सकते।
- **टीम विवाद।** एक ही file संपादित करने वाली कई टीमें merge conflicts बनाती हैं और काम को क्रमिक करती हैं। [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) के अनुसार, god object अक्सर एक ऐसे संगठन को प्रतिबिंबित करता है जहाँ कोई core domain का स्पष्ट स्वामी नहीं।
- **प्रदर्शन और संसाधन समस्याएँ।** Brown और अन्य नोट करते हैं कि Blob classes अक्सर किसी दिए संचालन की ज़रूरत से कहीं अधिक data load करती हैं, क्योंकि class का constructor या initializer हर किसी के लिए सब कुछ तैयार करता है।
- **यह और अधिक अपने जैसे को आकर्षित करता है।** यह जितना बड़ा होता है, उतना ही अगले feature के लिए स्वाभाविक जगह बनता है, इसलिए समस्या चक्रवृद्धि होती है।

## उदाहरण

यहाँ एक online store से एक order-processing class है। यह “orders रखने वाली चीज़” के रूप में शुरू हुई और अब pricing, tax, inventory, payment, shipping, email, और reporting करती है।

```typescript
interface LineItem { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  shippingAddress: { country: string; region: string; postalCode: string };
  status: "pending" | "paid" | "shipped" | "canceled";
  totalCents?: number;
}

export class OrderManager {
  private taxRates = new Map<string, number>([["US-CA", 0.0725], ["US-NY", 0.04]]);
  private stock = new Map<string, number>();
  private dailyRevenueCents = 0;

  constructor(
    private readonly db: Database,
    private readonly paymentGateway: PaymentGateway,
    private readonly mailer: Mailer,
    private readonly carrier: CarrierApi,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    // Inventory
    for (const item of order.items) {
      const available = this.stock.get(item.sku) ?? (await this.db.stockFor(item.sku));
      if (available < item.quantity) throw new Error(`Out of stock: ${item.sku}`);
    }

    // Pricing and promotions
    let subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    const customer = await this.db.customer(order.customerId);
    if (customer.loyaltyTier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;

    // Tax
    const regionKey = `${order.shippingAddress.country}-${order.shippingAddress.region}`;
    const tax = Math.round(subtotal * (this.taxRates.get(regionKey) ?? 0));

    // Shipping
    const quote = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + quote.cents;

    // Payment
    const charge = await this.paymentGateway.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    // Persistence and inventory update
    for (const item of order.items) {
      const left = (this.stock.get(item.sku) ?? 0) - item.quantity;
      this.stock.set(item.sku, left);
      await this.db.setStock(item.sku, left);
    }
    const saved = { ...order, status: "paid" as const, totalCents: total };
    await this.db.saveOrder(saved);

    // Notification and reporting
    await this.mailer.send(customer.email, "Order confirmed", `Total: ${total / 100}`);
    this.dailyRevenueCents += total;
    return saved;
  }

  async cancelOrder(orderId: string): Promise<void> { /* refunds, restock, email, revenue... */ }
  async shipOrder(orderId: string): Promise<void> { /* carrier label, email, status... */ }
  dailyRevenueReport(): string { return `Revenue today: ${this.dailyRevenueCents / 100}`; }
  updateTaxRate(region: string, rate: number): void { this.taxRates.set(region, rate); }
  // ...plus 40 more methods for returns, gift cards, invoices, CSV exports
}

declare interface Database {
  stockFor(sku: string): Promise<number>;
  setStock(sku: string, qty: number): Promise<void>;
  customer(id: string): Promise<{ email: string; loyaltyTier: "standard" | "gold" }>;
  saveOrder(order: Order): Promise<void>;
}
declare interface PaymentGateway { charge(token: string, cents: number, ref: string): Promise<{ ok: boolean; reason?: string }> }
declare interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
declare interface CarrierApi { quote(addr: Order["shippingAddress"], parcels: number): Promise<{ cents: number }> }
```

देखें यहाँ एक बदलाव की क्या लागत है। finance टीम digital goods के लिए एक नया tax नियम चाहती है: उन्हें वही method संपादित करना होगा जिसे warehouse टीम stock आरक्षण के लिए और marketing टीम promotions के लिए संपादित करती है। gold-tier छूट का परीक्षण करने के लिए एक नक़ली carrier, एक नक़ली payment gateway, और एक नक़ली mailer चाहिए, जिनमें से किसी का छूट से कोई लेना-देना नहीं। और `dailyRevenueCents` उस instance पर memory में रहता है जिसने भी अनुरोध परोसा, एक bug जिसे कोई नहीं देखता क्योंकि reporting checkout के अंदर दबी है।

## रीफ़ैक्टर किया गया समाधान

इलाज class के अंदर छिपी अलग ज़िम्मेदारियों को खोजना और हर एक को एक घर देना है, [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) और [क्लास निकालें](../क्लास-निकालें/) को बार-बार लागू करते हुए। हर निकाली class को आंतरिक रूप से [हाई कोहेज़न](../हाई-कोहेज़न/) और दूसरों से [लो कपलिंग](../लो-कपलिंग/) होना चाहिए। व्यवहार उस data के बगल में जाता है जिसे यह उपयोग करता है, [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) का अनुसरण करते हुए।

```typescript
// Pricing: pure, no I/O, trivially testable.
export class PricingPolicy {
  subtotalFor(items: LineItem[], tier: "standard" | "gold"): number {
    let subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    if (tier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;
    return subtotal;
  }
}

export class TaxCalculator {
  constructor(private readonly rates: ReadonlyMap<string, number>) {}
  taxFor(subtotalCents: number, address: Order["shippingAddress"]): number {
    const rate = this.rates.get(`${address.country}-${address.region}`) ?? 0;
    return Math.round(subtotalCents * rate);
  }
}

export class Inventory {
  constructor(private readonly db: Pick<Database, "stockFor" | "setStock">) {}
  async ensureAvailable(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if ((await this.db.stockFor(item.sku)) < item.quantity) {
        throw new Error(`Out of stock: ${item.sku}`);
      }
    }
  }
  async reserve(items: LineItem[]): Promise<void> {
    for (const item of items) {
      await this.db.setStock(item.sku, (await this.db.stockFor(item.sku)) - item.quantity);
    }
  }
}

export type OrderEvent = { type: "order-paid"; order: Order; email: string };

// Checkout only coordinates. It owns no business rules of its own.
export class CheckoutService {
  constructor(
    private readonly inventory: Inventory,
    private readonly pricing: PricingPolicy,
    private readonly tax: TaxCalculator,
    private readonly carrier: CarrierApi,
    private readonly payments: PaymentGateway,
    private readonly orders: Pick<Database, "customer" | "saveOrder">,
    private readonly publish: (event: OrderEvent) => Promise<void>,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    await this.inventory.ensureAvailable(order.items);
    const customer = await this.orders.customer(order.customerId);
    const subtotal = this.pricing.subtotalFor(order.items, customer.loyaltyTier);
    const tax = this.tax.taxFor(subtotal, order.shippingAddress);
    const shipping = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + shipping.cents;

    const charge = await this.payments.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    await this.inventory.reserve(order.items);
    const paid: Order = { ...order, status: "paid", totalCents: total };
    await this.orders.saveOrder(paid);
    await this.publish({ type: "order-paid", order: paid, email: customer.email });
    return paid;
  }
}

// Usage: confirmation email and revenue reporting subscribe to events instead
// of living inside checkout.
const pricing = new PricingPolicy();
console.assert(pricing.subtotalFor([{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_500 }], "gold") === 2_700);
```

अब हर नीति के पास बदलने का एक कारण और एक स्वामी है। pricing नियम microseconds में सादे मानों के साथ परीक्षित होते हैं। सूचना और राजस्व reporting एक `order-paid` घटना पर प्रतिक्रिया करते हैं ([ऑब्ज़र्वर](../ऑब्ज़र्वर/) देखें), इसलिए एक नया subscriber कभी checkout को नहीं छूता। `CheckoutService` अभी भी सबसे व्यस्त class है, लेकिन यह तय करने के बजाय समन्वय करती है, जो वह काम है जो एक [सर्विस लेयर](../सर्विस-लेयर/) को करना है।

एक वास्तविक codebase में आप शायद ही कभी यह एक commit में करते हैं। Feathers और Fowler का अनुसरण करते हुए एक सुरक्षित क्रम:

1. **वर्तमान व्यवहार pin करें** god object के public methods के आसपास characterization परीक्षणों के साथ, भले ही मोटे हों।
2. **समूहों का नक़्शा बनाएँ।** हर field और उसे उपयोग करने वाले methods सूचीबद्ध करें। methods के समूह जो आपस में fields साझा करते हैं लेकिन दूसरों के साथ नहीं, आपकी उम्मीदवार classes हैं।
3. **सबसे शुद्ध समूह पहले निकालें**, आमतौर पर pricing या tax जैसी गणनाएँ, [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/), और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) का उपयोग करते हुए।
4. **god object पर एक प्रत्यायोजित method छोड़ें** ताकि callers काम करते रहें, फिर callers को migrate करें और प्रतिनिधि हटाएँ।
5. **दोहराएँ** I/O-भारी समूहों के लिए, पूरी निर्भरता के बजाय संकीर्ण interfaces (`Pick<Database, ...>`) inject करते हुए।
6. **जब काफ़ी अच्छा हो तब रुकें।** लक्ष्य ऐसी classes हैं जिन्हें एक व्यक्ति अपने दिमाग़ में रख सके, classes की अधिकतम संख्या नहीं।

विपरीत विफलता की ओर झूलने से सावधान रहें। हर method को अपनी class में निकालना, या सारा data records में छोड़ना जबकि तर्क “service” classes में रहता है, एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) या [पोल्टरगाइस्ट](../पोल्टरगाइस्ट/) classes का एक झुंड उत्पन्न करता है। लक्ष्य ऐसे objects हैं जो अपने data और उस पर व्यवहार दोनों के स्वामी हों।

## कब उपयोग करें

एक god object कभी लक्ष्य नहीं है, लेकिन कुछ स्थितियाँ एक व्यापक, केंद्रीय class को एक उचित, जानबूझकर चुनाव बनाती हैं:

- **छोटी स्क्रिप्ट और प्रोटोटाइप।** एक क्लास वाला 300-पंक्ति का कमांड-लाइन उपकरण ठीक है। एंटी-पैटर्न वृद्धि और साझा बदलाव के बारे में है, एक अकेली क्लास के अस्तित्व के बारे में नहीं।
- **एक वास्तविक मुखौटा।** एक [फ़साड](../फ़साड/) एक उपप्रणाली पर एक व्यापक इंटरफ़ेस प्रस्तुत करता है, लेकिन यह लागू करने के बजाय प्रत्यायोजित करता है। कई मेथड स्वीकार्य हैं अगर हर एक एक-पंक्ति अग्रेषण है।
- **संरचना मूल और कॉन्फ़िगरेशन।** वह जगह जहाँ एप्लिकेशन अपनी निर्भरताओं को एक साथ जोड़ता है वैध रूप से हर चीज़ के बारे में जानती है। इसे केवल ऑब्जेक्ट बनाने चाहिए, व्यावसायिक तर्क नहीं चलाना।
- **उत्पन्न कोड।** एक स्कीमा से उत्पन्न प्रोटोकॉल स्टब या ओआरएम क्लाइंट रखरखाव लागत के बिना विशाल हो सकते हैं, क्योंकि कोई उन्हें हाथ से संपादित नहीं करता।
- **विरासत कोड जिसे आप सेवानिवृत्त करने वाले हैं।** अगर एक मॉड्यूल को एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) के ज़रिए बदला जा रहा है, तो इसकी गॉड क्लास को रीफ़ैक्टर करना व्यर्थ प्रयास हो सकता है। इसे सीमित करें, इसके किनारों का परीक्षण करें, और आगे बढ़ें।

## कब उपयोग न करें

- **जब एक से अधिक टीम या व्यक्ति नियमित रूप से class बदलते हैं।** merge conflicts और समन्वय लागत हर योगदानकर्ता के साथ बढ़ती है, और class delivery के लिए एक बाधा बन जाती है।
- **जब class domain नियमों को infrastructure के साथ मिलाती है।** SQL और HTTP calls के बगल में pricing तर्क का अलगाव में परीक्षण या बदलाव नहीं हो सकता।
- **जब कोड के जीवित रहने और बढ़ने की अपेक्षा है।** हर नया feature class को बाद में बाँटना कठिन बनाता है, इसलिए लागत कम रहते हुए ज़िम्मेदारियाँ अलग करना शुरू करें।
- **जब unit परीक्षणों को विस्तृत सेटअप चाहिए।** अगर एक व्यवहार के परीक्षण का मतलब पूरी दुनिया बनाना है, तो class बहुत अधिक की स्वामी है।
- **जब एक feature में बदलाव दूसरे को तोड़ता रहता है।** वह एक अकेली class के अंदर [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) है, और इसे बाँटने का सबसे स्पष्ट संकेत।

## संबंधित पैटर्न

- [बड़ी क्लास](../बड़ी-क्लास/): code smell जो आमतौर पर एक god object का संकेत देता है; एक god object एक बड़ी class है जिसने नियंत्रण को भी केंद्रीकृत किया है।
- [क्लास निकालें](../क्लास-निकालें/): एक को तोड़ने के लिए प्राथमिक refactoring।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): वह सिद्धांत जिसका एक god object सबसे सीधे उल्लंघन करता है।
- [हाई कोहेज़न](../हाई-कोहेज़न/) और [लो कपलिंग](../लो-कपलिंग/): GRASP (General Responsibility Assignment Software Patterns) लक्ष्य जिनके लिए refactored डिज़ाइन लक्ष्य करता है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): वह smell जो आप महसूस करते हैं जब असंबंधित बदलाव सभी एक ही class में आते हैं।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): सिस्टम-स्तरीय संबंधी; एक god object अक्सर मिट्टी का घना केंद्र होता है।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): उसी असंतुलन का data-class पक्ष, और refactoring करते समय बचने का जाल।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): god object में methods जो अपने से अधिक दूसरी class का data उपयोग करते हैं, और वहाँ जाने चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। “The Blob” पर अध्याय इस anti-pattern का विहित वर्णन है।
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996। सिस्टम बुद्धि को समान रूप से वितरित करने और god classes से बचने पर heuristics।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Large Class और Divergent Change smells और Extract Class refactoring को कवर करता है। <https://refactoring.com/>
- Michele Lanza और Radu Marinescu, *Object-Oriented Metrics in Practice*, Springer, 2006। God Class के लिए एक metrics-आधारित पहचान रणनीति परिभाषित करता है।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। बड़ी classes को बाँटने से पहले परीक्षण में लाने की तकनीकें।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Single Responsibility Principle का मूल पुस्तक-लंबा उपचार।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। domain अवधारणाओं का नाम देना व्यवहार को रहने की जगह कैसे देता है।
- Wikipedia, “God object”। <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, “Anti-pattern”। <https://en.wikipedia.org/wiki/Anti-pattern>
