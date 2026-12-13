---
title: प्योर फ़ैब्रिकेशन
slug: प्योर-फ़ैब्रिकेशन
category: grasp
kind: pattern
summary: एक ऐसी क्लास ईजाद करें जो किसी डोमेन अवधारणा को नहीं दर्शाती, ताकि आप उसे एक ऐसी ज़िम्मेदारी दे सकें जो कहीं और संसक्ति या कपलिंग को नुक़सान पहुँचाएगी।
aliases:
  - गढ़ी गई क्लास
  - Fabricated Class
tags:
  - grasp
  - responsibility-assignment
  - object-oriented-design
  - cohesion
related:
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - हाई-कोहेज़न
  - लो-कपलिंग
  - इनडायरेक्शन
  - रिपॉज़िटरी
  - डोमेन-सर्विस
  - एनीमिक-डोमेन-मॉडल
  - प्रोटेक्टेड-वेरिएशन
---
# प्योर फ़ैब्रिकेशन

## सारांश

प्योर फ़ैब्रिकेशन कहता है कि जब समस्या डोमेन की कोई क्लास फूले या उलझे बिना एक ज़िम्मेदारी नहीं ले सकती, तो आपको एक ऐसी क्लास गढ़नी चाहिए जो ले सके। नई क्लास “गढ़ी गई” है क्योंकि वह किसी ऐसी चीज़ से मेल नहीं खाती जिसका एक डोमेन विशेषज्ञ नाम लेगा, और “शुद्ध” है क्योंकि वह केवल डिज़ाइन को साफ़ रखने के लिए मौजूद है। रिपॉज़िटरी, गेटवे, कैलकुलेटर और शेड्यूलर इसके रोज़मर्रा के परिणाम हैं।

## अन्य नाम

गढ़ी गई क्लास (Fabricated Class)। Craig Larman, जिन्होंने इस पैटर्न को नौ [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) (General Responsibility Assignment Software Patterns) सिद्धांतों में से एक के रूप में सूचीबद्ध किया, केवल Pure Fabrication नाम का उपयोग करते हैं; “fabricated class” शिक्षण सामग्री में आम संक्षिप्त रूप है।

## उद्देश्य

ज़िम्मेदारियों के एक सुसंगत समूह को एक कृत्रिम, सुविधा क्लास को सौंपना जब उन्हें एक डोमेन क्लास को देना [हाई कोहेज़न](../हाई-कोहेज़न/) या [लो कपलिंग](../लो-कपलिंग/) का उल्लंघन करेगा, ताकि डोमेन क्लासें केंद्रित रहें और तकनीकी काम पुनः उपयोग योग्य रहे।

## समस्या

[इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) से शुरू करें, पहला GRASP नियम: एक ज़िम्मेदारी उस क्लास को दें जिसके पास उसे पूरा करने के लिए ज़रूरी जानकारी है। एक `Order` अपनी पंक्तियाँ, अपना ग्राहक और अपनी स्थिति जानता है, इसलिए उस नियम से एक `Order` को पता होना चाहिए कि ख़ुद को कैसे सेव करे। उसके पास सारा डेटा है।

नियम का शाब्दिक पालन करें और एक ऑनलाइन दुकान की `Order` क्लास में जल्द ही SQL बनाने वाला एक `save()` मेथड, पंक्तियाँ पार्स करने वाला एक `load(id)` स्टैटिक मेथड, एक डेटाबेस ड्राइवर पर निर्भरता, और `order_lines` टेबल स्कीमा का ज्ञान होता है। फिर कोई `Customer.save()`, `Product.save()` और `Shipment.save()` जोड़ता है, हर एक कनेक्शन संचालन, पुनः प्रयास और ट्रांज़ैक्शन लॉजिक की अपनी कॉपी के साथ। डेटाबेस क्लाइंट में एक बदलाव हर डोमेन क्लास को छूता है। `Order` पर छूट नियमों के एक यूनिट टेस्ट को अब एक डेटाबेस, या उसका एक मॉक, चाहिए, क्योंकि क्लास अपने ड्राइवर के बिना नहीं बनाई जा सकती। डोमेन मॉडल एक स्थायित्व परत बन गया है जिसके भीतर कुछ बिज़नेस नियम छिपे हैं।

स्थायित्व पारंपरिक मामला है, लेकिन एकमात्र नहीं। वह लॉजिक कहाँ जाए जो बिना अंतराल के अगला इनवॉइस नंबर आवंटित करता है? उसे सभी इनवॉइस में साझा एक सीक्वेंस चाहिए, जिसका कोई अकेला `Invoice` मालिक नहीं है। वह कोड कहाँ जाए जो एक ऑर्डर को PDF में बदलता है? वह एल्गोरिद्म कहाँ जाए जो ऑर्डर पंक्तियों को वेयरहाउस और वज़न के अनुसार पार्सल में समूहित करता है? डोमेन मॉडल से हर उत्तर Information Expert के आधार पर बचाव योग्य है और हर दूसरे आधार पर हानिकारक।

## संदर्भ और प्रभावी कारक

- **Information Expert ज़िम्मेदारियों को डेटा की ओर खींचता है।** वह प्रवृत्ति आमतौर पर सही है, और यह ऐसे ऑब्जेक्ट बनाती है जो एनीमिक डेटा थैलों के बजाय काम करते हैं।
- **कुछ ज़िम्मेदारियाँ तकनीकी हैं, अवधारणात्मक नहीं।** सेव करना, भेजना, रेंडर करना और कैश करना मशीन के बारे में है, व्यवसाय के बारे में नहीं। उन्हें डोमेन क्लासों में मिलाना संसक्ति घटाता है।
- **तकनीकी काम सामान्य होने की प्रवृत्ति रखता है।** ऑब्जेक्ट को पंक्तियों से मैप करने या एक HTTP कॉल का पुनः प्रयास करने वाला कोड कई डोमेन क्लासों की सेवा कर सकता है। उसे हर एक में दोहराना इन्फ्रास्ट्रक्चर से कपलिंग बढ़ाता है।
- **कुछ ज़िम्मेदारियाँ कई ऑब्जेक्ट में फैली हैं।** नंबर आवंटन, शेड्यूलिंग और बैच मूल्य निर्धारण को एक ऐसा दृश्य चाहिए जो किसी अकेले डोमेन ऑब्जेक्ट के पास नहीं है।
- **टेस्ट और बदलाव छोटी, केंद्रित क्लासें चाहते हैं।** बदलने के एक कारण वाली क्लास टेस्ट करने में आसान और संपादित करने में सुरक्षित है, जो दूसरी शब्दावली में [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) है।
- **हर ईजाद की गई क्लास डिज़ाइन को डोमेन से दूर ले जाती है।** बहुत अधिक गढ़ी गई क्लासें और कोड व्यवसाय के एक मॉडल के बजाय मैनेजर और हेल्पर की एक सूची की तरह पढ़ा जाता है।

## समाधान

जब Information Expert एक ज़िम्मेदारी को एक डोमेन क्लास में रखेगा और ऐसा करना संसक्ति, कपलिंग या पुनः उपयोग को नुक़सान पहुँचाएगा, तो एक नई क्लास बनाएँ जिसके अस्तित्व का एकमात्र कारण वह ज़िम्मेदारी है। उसका नाम उसके काम पर रखें (`OrderRepository`, `InvoiceNumberAllocator`, `ParcelPlanner`), उसे एक संकीर्ण इंटरफ़ेस दें, और डोमेन क्लासों को उस पर निर्भर होने दें या उसके द्वारा संभाले जाने दें।

Larman इसे दो प्रकार के विघटन के बीच एक चुनाव के रूप में रखते हैं। प्रतिनिधित्वात्मक विघटन डोमेन को दर्शाता है: एक `Order` है क्योंकि व्यवसाय ऑर्डर के बारे में बात करता है। व्यवहारात्मक विघटन कोड को उसके काम के अनुसार समूहित करता है: एक `ParcelPlanner` है क्योंकि पार्सल की योजना बनाना एक सुसंगत काम है। एक अच्छे डिज़ाइन में अधिकांश ऑब्जेक्ट पहले प्रकार से आते हैं। प्योर फ़ैब्रिकेशन दूसरे प्रकार का उपयोग करने का लाइसेंस है जब पहला विफल हो।

प्रतिभागी हैं:

- **डोमेन क्लासें**: व्यवसाय को मॉडल करने वाले ऑब्जेक्ट, जैसे `Order` और `Customer`। वे बिज़नेस नियम रखती हैं और तकनीकी या क्रॉस-कटिंग काम खो देती हैं।
- **गढ़ी गई क्लास**: ईजाद की गई क्लास, जैसे `OrderRepository`। यह एक सुसंगत ज़िम्मेदारी रखती है और आमतौर पर डोमेन शब्दावली में इसका कोई समकक्ष नहीं होता।
- **क्लाइंट**: यूज़ केस या [कंट्रोलर](../कंट्रोलर/) जो एक रिक्वेस्ट पूरी करने के लिए डोमेन क्लासों और गढ़ी गई क्लासों का समन्वय करता है।

एक गढ़ी गई क्लास अक्सर एक [इनडायरेक्शन](../इनडायरेक्शन/) भी होती है: डोमेन और डेटाबेस के बीच एक रिपॉज़िटरी रखना उन्हें अलग करता है। हालाँकि दोनों पैटर्न अलग प्रश्नों का उत्तर देते हैं। प्योर फ़ैब्रिकेशन पूछता है “यह काम कौन करे?” और उत्तर देता है “एक क्लास जिसे हम ईजाद करें”। Indirection पूछता है “मैं इन दो चीज़ों को अलग कैसे रखूँ?” और उत्तर देता है “उनके बीच कुछ रखो”। कई गढ़ी गई क्लासें दोनों उद्देश्यों की सेवा करती हैं, और कई मध्यस्थ गढ़ी गई क्लासें हैं, लेकिन कोई भी दूसरे की गारंटी नहीं देता।

## संरचना

```mermaid
classDiagram
    class ConfirmOrder {
        +execute(orderId) Promise~string~
    }
    class Order {
        +addLine(product, qty)
        +totalCents() number
        +confirm(invoiceNumber)
    }
    class OrderRepository {
        <<interface>>
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class SqlOrderRepository {
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class InvoiceNumberAllocator {
        +next(year) Promise~string~
    }
    ConfirmOrder --> Order : confirms
    ConfirmOrder --> OrderRepository : loads and saves through
    ConfirmOrder --> InvoiceNumberAllocator : asks for a number
    OrderRepository <|.. SqlOrderRepository
    SqlOrderRepository ..> Order : maps to rows
```

`ConfirmOrder` यूज़ केस है। यह `Order` से बिज़नेस नियम लागू करने को कहता है, जिनका `Order` विशेषज्ञ है। यह स्थायित्व `OrderRepository` को और नंबर आवंटन `InvoiceNumberAllocator` को सौंपता है, दो क्लासें जिन्हें बिक्री विभाग में कोई नहीं पहचानेगा। `Order` का उनमें से किसी की ओर कोई तीर नहीं है: यह नहीं जानता कि यह संग्रहीत होता है, और यह नहीं जानता कि नंबर कैसे चुने जाते हैं।

## उदाहरण

डोमेन क्लास अपने नियम रखती है और कुछ नहीं:

```typescript
type OrderStatus = "draft" | "confirmed" | "canceled";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

class Order {
  #lines: OrderLine[] = [];
  #status: OrderStatus = "draft";
  #invoiceNumber: string | null = null;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "draft") throw new Error("Only draft orders can change");
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.#lines.push(line);
  }

  totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  confirm(invoiceNumber: string): void {
    if (this.#lines.length === 0) throw new Error("Cannot confirm an empty order");
    this.#status = "confirmed";
    this.#invoiceNumber = invoiceNumber;
  }

  snapshot() {
    return { id: this.id, customerId: this.customerId, status: this.#status,
             invoiceNumber: this.#invoiceNumber, lines: [...this.#lines] };
  }

  static restore(s: ReturnType<Order["snapshot"]>): Order {
    const order = new Order(s.id, s.customerId);
    order.#lines = [...s.lines];
    order.#status = s.status;
    order.#invoiceNumber = s.invoiceNumber;
    return order;
  }
}
```

गढ़ी गई क्लासें वह काम ढोती हैं जो `Order` को फुला देता। रिपॉज़िटरी पहले एक इंटरफ़ेस के रूप में परिभाषित है, इसलिए डोमेन कोड भंडारण के विचार पर निर्भर है, SQL पर नहीं। एक छोटा `Db` टाइप आपके किसी भी डेटाबेस क्लाइंट का स्थान लेता है:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.query<{ id: string; customer_id: string; status: OrderStatus; invoice_number: string | null }>(
      "SELECT id, customer_id, status, invoice_number FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      "SELECT sku, quantity, unit_price_cents FROM order_lines WHERE order_id = $1", [id]);
    return Order.restore({
      id: row.id, customerId: row.customer_id, status: row.status, invoiceNumber: row.invoice_number,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    });
  }

  async save(order: Order): Promise<void> {
    const s = order.snapshot();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, status, invoice_number) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET status = $3, invoice_number = $4`,
        [s.id, s.customerId, s.status, s.invoiceNumber]);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [s.id]);
      for (const l of s.lines) {
        await tx.query("INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [s.id, l.sku, l.quantity, l.unitPriceCents]);
      }
    });
  }
}

class InvoiceNumberAllocator {
  constructor(private readonly db: Db) {}

  // Gap-free per-year sequence; the row lock serializes concurrent callers.
  async next(year: number): Promise<string> {
    const [row] = await this.db.query<{ value: number }>(
      `INSERT INTO invoice_sequences (year, value) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET value = invoice_sequences.value + 1
       RETURNING value`, [year]);
    return `INV-${year}-${String(row.value).padStart(6, "0")}`;
  }
}
```

यूज़ केस उनका समन्वय करता है। ध्यान दें कि हर क्लास का एक काम है जिसे आप एक वाक्य में कह सकते हैं:

```typescript
interface InvoiceNumberSource { next(year: number): Promise<string> }

class ConfirmOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly invoiceNumbers: InvoiceNumberSource,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(orderId: string): Promise<string> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const number = await this.invoiceNumbers.next(this.clock().getUTCFullYear());
    order.confirm(number);
    await this.orders.save(order);
    return number;
  }
}
```

लाभ टेस्ट में दिखता है। `Order` पर बिज़नेस नियमों को किसी डेटाबेस की ज़रूरत नहीं, और यूज़ केस एक इन-मेमोरी गढ़ी गई क्लास के विरुद्ध चलता है:

```typescript
class InMemoryOrderRepository implements OrderRepository {
  readonly #rows = new Map<string, ReturnType<Order["snapshot"]>>();
  async findById(id: string) { const s = this.#rows.get(id); return s ? Order.restore(s) : null; }
  async save(order: Order) { this.#rows.set(order.id, order.snapshot()); }
}

const repo = new InMemoryOrderRepository();
const draft = new Order("ord-42", "cust-7");
draft.addLine({ sku: "KETTLE-01", quantity: 2, unitPriceCents: 4_999 });
await repo.save(draft);

const fakeNumbers: InvoiceNumberSource = { next: async (year) => `INV-${year}-000001` };
const invoice = await new ConfirmOrder(repo, fakeNumbers, () => new Date("2026-03-01")).execute("ord-42");
console.log(invoice); // "INV-2026-000001"
```

## कब उपयोग करें

- एक ज़िम्मेदारी तकनीकी है (स्थायित्व, मैसेजिंग, रेंडरिंग, सीरियलाइज़ेशन, कैशिंग) और उसे एक डोमेन क्लास में रखना इन्फ्रास्ट्रक्चर को मॉडल में खींच लाएगा।
- वही तकनीकी काम अन्यथा कई डोमेन क्लासों में दोहराया जाएगा; एक गढ़ी गई क्लास उन सबकी सेवा कर सकती है।
- एक ज़िम्मेदारी को कई ऑब्जेक्ट में फैली जानकारी चाहिए, जैसे सीक्वेंस नंबर आवंटित करना, शिफ़्ट शेड्यूल करना, या एक डिलीवरी रूट अनुकूलित करना।
- एक डोमेन क्लास उन निर्भरताओं के कारण टेस्ट में बनाना कठिन हो गई है जो उसके कई कामों में से केवल एक की सेवा करती हैं।
- एक एल्गोरिद्म अपने नाम और टेस्ट के योग्य होने लायक बड़ा और सुसंगत है, फिर भी किसी अकेली एंटिटी का नहीं है (एक टैक्स इंजन, एक पार्सल पैकर, एक धोखाधड़ी स्कोरर)।

## कब उपयोग न करें

- एक डोमेन क्लास पहले से डेटा रखती है और व्यवहार उसके उद्देश्य में फ़िट होता है। पहले [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) लागू करें; एक ऑर्डर की पंक्तियों का योग करने के लिए एक `OrderTotalCalculator` ईजाद करना बस `Order` से उसका स्वाभाविक व्यवहार छीन लेता है।
- गढ़ी गई क्लास अपने किसी लॉजिक के बिना एक पतला पास-थ्रू होगी। वह एक [मिडिल मैन](../मिडिल-मैन/) है, और आप बिना किसी लाभ के अप्रत्यक्षता की क़ीमत चुकाते हैं।
- आप आदत से हर ऑपरेशन के लिए “सर्विस” क्लासें गढ़ रहे हैं। परिणाम एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) है: बिना व्यवहार वाली डेटा क्लासें और सारा काम करने वाली प्रक्रियात्मक सर्विस।
- गढ़ी गई क्लास असंबंधित काम इकट्ठा करेगी (“OrderManager”, “OrderHelper”)। एक अकेली ज़िम्मेदारी के बिना गढ़ी गई क्लास एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) की शुरुआत है।
- प्रोग्राम एक छोटी स्क्रिप्ट या एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) डिज़ाइन है जहाँ रक्षा करने को कोई डोमेन मॉडल नहीं है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डोमेन क्लासें सुसंगत और इन्फ्रास्ट्रक्चर से मुक्त रहती हैं | ऐसी क्लासें जोड़ता है जिन्हें एक डोमेन विशेषज्ञ नहीं पहचानता |
| तकनीकी कोड एक बार लिखा जाता है और कई डोमेन क्लासों में पुनः उपयोग होता है | अधिक उपयोग डोमेन ऑब्जेक्ट से व्यवहार निकाल देता है और एक एनीमिक मॉडल देता है |
| गढ़ी गई क्लासें इंटरफ़ेस के पीछे बैठ सकती हैं, जो टेस्टिंग और प्रतिस्थापन आसान बनाता है | पाठकों को एक यूज़ केस फ़ॉलो करने के लिए अधिक जगहों पर देखना पड़ता है |
| क्रॉस-ऑब्जेक्ट एल्गोरिद्म को एक अकेला, नामित घर मिलता है | “Manager” या “Helper” नाम वाली गढ़ी गई क्लासें असंबंधित ज़िम्मेदारियाँ आकर्षित करती हैं |
| डोमेन को इन्फ्रास्ट्रक्चर से अलग करने वाले परतदार और हेक्सागोनल डिज़ाइन से मेल खाता है | विशेषज्ञ और गढ़ी गई क्लास के बीच चुनाव एक निर्णय का प्रश्न है जिस पर टीमें बहस करती हैं |

केंद्रीय तनाव Information Expert और High Cohesion के बीच है। Expert कहता है “व्यवहार को डेटा के साथ रखो”, और वह डिज़ाइन को ऑब्जेक्ट-ओरिएंटेड रखता है। संसक्ति कहती है “हर क्लास को एक चीज़ के बारे में रखो”, और इसका मतलब कभी-कभी व्यवहार को उस डेटा से दूर खींचना है जिसे वह छूता है। प्योर फ़ैब्रिकेशन तकनीकी और क्रॉस-कटिंग ज़िम्मेदारियों के लिए टकराव हल करता है, और केवल उन्हीं के लिए। एक उपयोगी टेस्ट: अगर एक डोमेन विशेषज्ञ व्यवहार को ऐसी चीज़ के रूप में वर्णित करेगा जो ऑब्जेक्ट स्वयं करता है (“एक ऑर्डर की पुष्टि होती है”, “एक ऋण पर ब्याज बढ़ता है”), तो उसे डोमेन ऑब्जेक्ट पर रखें। अगर वे उसे ऐसी चीज़ के रूप में वर्णित करेंगे जो कई ऑब्जेक्ट के साथ या सिस्टम द्वारा की जाती है (“ऑर्डर संग्रहीत होते हैं”, “इनवॉइस को नंबर दिए जाते हैं”), तो गढ़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **गढ़ी गई क्लासों का नाम उनके काम पर रखें।** `OrderRepository`, `ParcelPlanner` और `InvoiceNumberAllocator` बताते हैं कि वे क्या करती हैं। `OrderService` और `OrderManager` कुछ नहीं बताते और अव्यवस्था को आमंत्रित करते हैं।
- **जहाँ हो सके डोमेन को गढ़ी गई क्लास से अनजान रखें।** ऊपर `Order` कभी रिपॉज़िटरी इम्पोर्ट नहीं करता। गढ़ी गई क्लासों को सीधे कॉल करने वाले डोमेन ऑब्जेक्ट (`order.save()` एक रिपॉज़िटरी को डेलिगेट करते हुए) कपलिंग को एक नए रूप में वापस लाते हैं।
- **इन्फ्रास्ट्रक्चर को छूने वाली गढ़ी गई क्लासों पर एक इंटरफ़ेस रखें।** यह गढ़ी गई क्लास को एक [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/) बिंदु में बदलता है और इन-मेमोरी विकल्पों को तुच्छ बनाता है। Fowler एक पैकेज में इंटरफ़ेस, दूसरे में कार्यान्वयन वाली व्यवस्था को [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) कहते हैं।
- **डोमेन सर्विस को तकनीकी गढ़ी गई क्लासों से अलग करें।** डोमेन-ड्रिवन डिज़ाइन में, एक [डोमेन सर्विस](../डोमेन-सर्विस/) एक ऐसा ऑपरेशन है जो बिज़नेस शब्दावली का हिस्सा है लेकिन किसी एंटिटी का नहीं (“अकाउंट के बीच धनराशि स्थानांतरित करो”)। यह GRASP अर्थ में एक गढ़ी गई क्लास है, लेकिन यह डोमेन भाषा बोलती है। एक रिपॉज़िटरी भंडारण की भाषा बोलती है। उन्हें अलग मॉड्यूल में रखें।
- **अनुपात पर नज़र रखें।** अगर आपका अधिकांश व्यवहार गढ़ी गई क्लासों में रहता है और आपकी एंटिटी गेटर और सेटर हैं, तो व्यवहार को विशेषज्ञों की ओर वापस धकेलें।
- **गढ़ी गई क्लास को उसकी अपनी सीमा पर टेस्ट करें।** रिपॉज़िटरी टेस्ट एक कंटेनर में एक असली डेटाबेस के विरुद्ध चलाएँ, और उसके ऊपर का सब कुछ एक इन-मेमोरी संस्करण के विरुद्ध।

## ज्ञात उपयोग

- *Applying UML and Patterns* में Larman के अपने उदाहरणों में बिक्री सेव करने के लिए एक `PersistentStorage` क्लास और उनके Monopoly केस स्टडी में पासे फेंकने वाला `Cup` शामिल है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/) और [डेटा मैपर](../डेटा-मैपर/) पैटर्न, जैसा Hibernate, Entity Framework Core और TypeORM जैसे ऑब्जेक्ट-रिलेशनल मैपर द्वारा लागू किया गया, ऐसी गढ़ी गई क्लासें हैं जो एंटिटी को SQL से मुक्त रखती हैं।
- Spring और ASP.NET Core एप्लिकेशन आमतौर पर कंट्रोलर, एप्लिकेशन सर्विस और रिपॉज़िटरी अलग करते हैं, हर एक एक गढ़ी गई भूमिका जिसका बिज़नेस डोमेन में कोई समकक्ष नहीं।
- Java का `java.util.concurrent.ScheduledExecutorService` और इसी तरह के जॉब शेड्यूलर “इसे बाद में चलाओ” के लिए गढ़ी गई क्लासें हैं, एक ऐसी ज़िम्मेदारी जिसका कोई बिज़नेस ऑब्जेक्ट मालिक नहीं।
- टेम्पलेट इंजन और Jackson के `ObjectMapper` जैसे सीरियलाइज़र रेंडरिंग और सीरियलाइज़ेशन को रेंडर किए जा रहे ऑब्जेक्ट से बाहर निकालते हैं।

## संबंधित पैटर्न

- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): डिफ़ॉल्ट नियम जिस पर प्योर फ़ैब्रिकेशन तब भारी पड़ता है जब उसका पालन संसक्ति या कपलिंग को नुक़सान पहुँचाएगा।
- [हाई कोहेज़न](../हाई-कोहेज़न/): गढ़ने का मुख्य कारण; एक गढ़ी गई क्लास ख़ुद को और डोमेन क्लास दोनों को केंद्रित रखती है।
- [लो कपलिंग](../लो-कपलिंग/): गढ़ी गई क्लासें इन्फ्रास्ट्रक्चर निर्भरताओं को मॉडल में फैलाने के बजाय एक जगह अलग करती हैं।
- [इनडायरेक्शन](../इनडायरेक्शन/): एक गढ़ी गई क्लास अक्सर वह मध्यस्थ होती है जो दो हिस्सों को अलग करती है; Indirection स्थान के बारे में है, प्योर फ़ैब्रिकेशन ईजाद के बारे में।
- [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/): एक गढ़ी गई क्लास को एक इंटरफ़ेस के पीछे रखना डोमेन को इन्फ्रास्ट्रक्चर में बदलावों से बचाता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): बिज़नेस एप्लिकेशन में सबसे आम ठोस गढ़ी गई क्लास।
- [डोमेन सर्विस](../डोमेन-सर्विस/): एक गढ़ी गई क्लास जो तकनीकी परत के बजाय डोमेन भाषा का हिस्सा है।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): बहुत उत्सुकता से गढ़ने का विफलता रूप।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। “GRASP: More Objects with Responsibilities” अध्याय Indirection और Protected Variations के साथ Pure Fabrication प्रस्तुत करता है।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Repository, Data Mapper, Gateway और Separated Interface सभी गढ़ी गई क्लासें हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Repository”, Catalog of Patterns of Enterprise Application Architecture में। <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। सर्विस और रिपॉज़िटरी की इसकी चर्चाएँ ऐसे ऑब्जेक्ट का वर्णन करती हैं जो चीज़ों के बजाय ऑपरेशन और भंडारण को मॉडल करते हैं।
- Martin Fowler, “AnemicDomainModel”, 2003। सारे व्यवहार को सर्विस क्लासों में ले जाने के बारे में चेतावनी। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Rebecca Wirfs-Brock और Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002। ज़िम्मेदारी-संचालित डिज़ाइन, वह परंपरा जिस पर GRASP बनता है।
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
