---
title: लेयर्ड आर्किटेक्चर
slug: लेयर्ड-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक सिस्टम को क्षैतिज परतों में व्यवस्थित करें, जहाँ हर परत ऊपर की परत को सेवाएँ देती है और केवल नीचे की परत पर निर्भर होती है।
aliases:
  - परतदार आर्किटेक्चर
  - परतें
  - बहु-परत आर्किटेक्चर
  - Layers
  - N-layer architecture
  - Multilayered architecture
tags:
  - architecture-style
  - modularity
  - separation-of-concerns
  - monolith
related:
  - सरोकारों-का-पृथक्करण
  - हेक्सागोनल-आर्किटेक्चर
  - क्लीन-आर्किटेक्चर
  - ओनियन-आर्किटेक्चर
  - सर्विस-लेयर
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - क्लाइंट-सर्वर-आर्किटेक्चर
  - मॉड्यूलर-मोनोलिथ
---
# लेयर्ड आर्किटेक्चर

## सारांश

एक परतदार आर्किटेक्चर एक सिस्टम को क्षैतिज टुकड़ों में बाँटता है, हर एक एब्स्ट्रैक्शन के एक अलग स्तर पर: उदाहरण के लिए प्रस्तुति, एप्लिकेशन, डोमेन और डेटा एक्सेस। हर परत अपने ऊपर की परत को सेवाएँ देती है और केवल सीधे अपने नीचे की परत का उपयोग करती है। परिणाम एक ऐसा सिस्टम है जिसे आप एक बार में एक परत समझ सकते हैं, जहाँ डेटा कैसे संग्रहीत करते हैं या पेज कैसे रेंडर करते हैं इसमें एक बदलाव एक परत के भीतर रहता है।

## अन्य नाम

Layers (*Pattern-Oriented Software Architecture* में उपयोग किया गया नाम), n-layer आर्किटेक्चर, बहु-परत आर्किटेक्चर। जब परतें अलग मशीनों पर चलती हैं, तो लोग आमतौर पर इसे n-tier या [multitier आर्किटेक्चर](https://en.wikipedia.org/wiki/Multitier_architecture) कहते हैं।

## उद्देश्य

निम्न-स्तरीय और उच्च-स्तरीय चिंताओं को मिलाने वाले एक सिस्टम को इस तरह संरचित करें कि हर चिंता एब्स्ट्रैक्शन के एक स्तर पर रहे, निर्भरताएँ एक दिशा में इशारा करें, और हर परत को उन परतों को छुए बिना समझा, टेस्ट और बदला जा सके जो उस पर निर्भर नहीं हैं।

## समस्या

एक ऑर्डर प्रबंधन एप्लिकेशन की कल्पना करें जो मुट्ठी भर HTTP हैंडलर के रूप में शुरू हुआ। हर हैंडलर रिक्वेस्ट पार्स करता है, ग्राहक की क्रेडिट सीमा जाँचता है, टैक्स गणना करता है, SQL लिखता है, और एक JSON प्रतिक्रिया फ़ॉर्मेट करता है, सब एक फ़ंक्शन में। यह पहले दस एंडपॉइंट के लिए काम किया। अब अस्सी हैं।

टैक्स नियम पिछली तिमाही बदला, और किसी को इसे ग्यारह हैंडलर में खोजकर संपादित करना पड़ा; दो छूट गए। टीम एक रात्रिकालीन बैच जॉब जोड़ना चाहती है जो पुनः ऑर्डर देता है, लेकिन ऑर्डरिंग लॉजिक HTTP रिक्वेस्ट ऑब्जेक्ट से जुड़ा है, इसलिए बैच जॉब उसका पुनः उपयोग नहीं कर सकता। एक SQL बोली से दूसरी में एक डेटाबेस माइग्रेशन रिपॉज़िटरी की हर फ़ाइल को छूता है। यूनिट टेस्ट को एक चलता डेटाबेस और एक नकली HTTP सर्वर चाहिए, इसलिए कोई उन्हें नहीं लिखता।

मूल समस्या यह है कि एब्स्ट्रैक्शन के बहुत अलग स्तरों पर चिंताएँ (वायर फ़ॉर्मेट, बिज़नेस नियम, भंडारण विवरण) एक साथ उलझी हैं। हर बदलाव सब कुछ छूता है, और किसी चीज़ का एक नए संदर्भ में पुनः उपयोग नहीं हो सकता।

## संदर्भ और प्रभावी कारक

- **अलग हिस्से अलग कारणों से बदलते हैं।** यूज़र इंटरफ़ेस फ़ैशन मासिक बदलते हैं, बिज़नेस नियम त्रैमासिक, और भंडारण तकनीक शायद ही कभी लेकिन दर्दनाक ढंग से।
- **लोग विशेषज्ञता रखते हैं।** फ़्रंट-एंड डेवलपर, डोमेन विशेषज्ञ और डेटाबेस विशेषज्ञ एक-दूसरे के पैर पर पैर रखे बिना काम करना चाहते हैं।
- **पुनः उपयोग को अलगाव चाहिए।** जिस बिज़नेस लॉजिक को आप एक वेब हैंडलर, एक बैच जॉब और एक मैसेज उपभोक्ता से कॉल करना चाहते हैं, वह उनमें से किसी एक पर निर्भर नहीं हो सकता।
- **अप्रत्यक्षता की लागत है।** हर सीमा एक कॉल, एक मैपिंग और एक टाइप जोड़ती है, और बहुत अधिक सीमाएँ सरल फ़ीचर को बनाने में धीमा करती हैं।
- **सख़्ती बनाम सुविधा।** जब बीच की परत केवल डेटा आगे पास करती है तो एक परत छोड़ना लुभावना है, लेकिन हर छोड़ संरचना को क्षीण करता है।
- **प्रदर्शन।** कई परतों को पार करने वाला डेटा कई बार कॉपी और रूपांतरित हो सकता है।

## समाधान

सिस्टम को सबसे एब्स्ट्रैक्ट और उपयोगकर्ता-सामने से सबसे ठोस और इन्फ्रास्ट्रक्चरल तक क्रमित परतों में बाँटें। हर परत का एक सुपरिभाषित इंटरफ़ेस और निर्भरता की एक अकेली दिशा है: नीचे की ओर। एक परत अपने नीचे की परत को कॉल कर सकती है, और वह अपने ऊपर की परतों के बारे में कुछ नहीं जानती। यह पूरे सिस्टम के पैमाने पर लागू [चिंताओं का पृथक्करण](https://en.wikipedia.org/wiki/Separation_of_concerns) है।

बिज़नेस एप्लिकेशन के लिए एक आम विभाजन Martin Fowler द्वारा वर्णित तीन मुख्य परतों (प्रस्तुति, डोमेन और डेटा स्रोत) से शुरू होता है और प्रस्तुति और डोमेन के बीच एक एप्लिकेशन परत जोड़ता है:

- **प्रस्तुति परत**: इनपुट स्वीकार करती है और आउटपुट रेंडर करती है। HTTP कंट्रोलर, कमांड-लाइन पार्सर, UI व्यू। यह बाहरी दुनिया के फ़ॉर्मेट को नीचे की परत पर कॉल में अनुवादित करती है।
- **एप्लिकेशन (सर्विस) परत**: उपयोग मामलों का समन्वय करती है। यह ट्रांज़ैक्शन खोलती है, डोमेन ऑब्जेक्ट लोड करती है, डोमेन व्यवहार बुलाती है, और परिणाम सहेजती है। इसके अपने कोई बिज़नेस नियम नहीं हैं।
- **डोमेन (बिज़नेस) परत**: बिज़नेस नियम और मॉडल रखती है: ऑर्डर, क्रेडिट सीमाएँ, टैक्स नीतियाँ।
- **डेटा एक्सेस (स्थायित्व) परत**: डेटाबेस, फ़ाइलों और बाहरी सिस्टम से बात करती है, और उनके विवरणों को रिपॉज़िटरी या गेटवे के पीछे छिपाती है।

व्यवहार में दो रूप मायने रखते हैं:

- **सख़्त (बंद) परतीकरण**: एक परत केवल तुरंत नीचे की परत को कॉल कर सकती है। यह अलगाव को अधिकतम करता है।
- **शिथिल (खुला) परतीकरण**: एक परत नीचे की किसी भी परत को कॉल कर सकती है। यह पास-थ्रू कोड घटाता है लेकिन ऊपरी परतों को सिस्टम के अधिक हिस्से से जोड़ता है। Richards और Ford सुझाते हैं कि हर परत को संयोग से खुला होने देने के बजाय विशिष्ट परतों को जानबूझकर “खुला” चिह्नित करें, उदाहरण के लिए एक साझा यूटिलिटी परत।

यह विचार बिज़नेस सॉफ़्टवेयर से पुराना है। Edsger Dijkstra ने 1968 में THE मल्टीप्रोग्रामिंग सिस्टम को परतों के एक पदानुक्रम के रूप में संरचित किया, और [OSI मॉडल](https://en.wikipedia.org/wiki/OSI_model) जैसे नेटवर्क प्रोटोकॉल स्टैक सभी में सबसे प्रसिद्ध परतदार डिज़ाइन हैं।

## संरचना

```mermaid
flowchart TD
    Client([HTTP client / batch job]) --> P
    P[Presentation layer<br/>controllers, views] --> A
    A[Application layer<br/>use cases, transactions] --> D
    D[Domain layer<br/>entities, business rules] --> DA
    DA[Data access layer<br/>repositories, gateways] --> DB[(Database)]
```

एक रिक्वेस्ट शीर्ष पर प्रवेश करती है। प्रस्तुति परत उसे सत्यापित और एक उपयोग-मामला कॉल में अनुवादित करती है। एप्लिकेशन परत उपयोग मामले का संचालन करती है: यह डेटा एक्सेस परत के ज़रिए डोमेन ऑब्जेक्ट लोड करती है, उनसे बिज़नेस नियम लागू करने को कहती है, और परिणाम को स्थायी करती है। प्रतिक्रियाएँ उसी रास्ते से ऊपर बहती हैं। कोई तीर ऊपर की ओर इशारा नहीं करता: एक निचली परत कभी ऊँची परत से इम्पोर्ट नहीं करती, और अगर उसे एक को सूचित करना है, तो वह अपने स्वामित्व वाले एक कॉलबैक या इवेंट इंटरफ़ेस के ज़रिए करती है।

## उदाहरण

यह ऑर्डर सिस्टम चार परतों का उपयोग करता है। हर एक अपने मॉड्यूल में रहती है, और हर एक केवल नीचे की परत से इम्पोर्ट करती है। ध्यान दें कि डोमेन परत बिना I/O के शुद्ध TypeScript है, जो इसे टेस्ट करना तुच्छ बनाता है।

```typescript
// ---- domain layer (no I/O, no framework) ----
export class CreditLimitExceededError extends Error {
  constructor(public readonly customerId: string) {
    super(`Customer ${customerId} has exceeded their credit limit`);
    this.name = "CreditLimitExceededError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly lines: readonly OrderLine[],
  ) {
    if (lines.length === 0) throw new Error("An order needs at least one line");
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  totalWithTaxCents(taxRate: number): number {
    return Math.round(this.subtotalCents * (1 + taxRate));
  }
}

export interface Customer { id: string; creditLimitCents: number; openBalanceCents: number; region: string }

export function assertWithinCredit(customer: Customer, orderTotalCents: number): void {
  if (customer.openBalanceCents + orderTotalCents > customer.creditLimitCents) {
    throw new CreditLimitExceededError(customer.id);
  }
}

// ---- data access layer ----
export interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}
  async findById(id: string): Promise<Customer | undefined> {
    const rows = await this.db.query<Customer>(
      "SELECT id, credit_limit_cents AS \"creditLimitCents\", open_balance_cents AS \"openBalanceCents\", region FROM customers WHERE id = $1",
      [id],
    );
    return rows[0];
  }
  async addToBalance(id: string, cents: number): Promise<void> {
    await this.db.query("UPDATE customers SET open_balance_cents = open_balance_cents + $1 WHERE id = $2", [cents, id]);
  }
}

export class OrderRepository {
  constructor(private readonly db: Db) {}
  async save(order: Order, totalCents: number): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id, total_cents) VALUES ($1, $2, $3)", [order.id, order.customerId, totalCents]);
    for (const line of order.lines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
  }
}

// ---- application layer ----
const TAX_RATES: Record<string, number> = { "US-CA": 0.0725, "US-OR": 0, "US-NY": 0.04 };

export interface PlaceOrderCommand { customerId: string; lines: OrderLine[] }
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class OrderService {
  constructor(private readonly db: Db) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    return this.db.transaction(async (tx) => {
      const customers = new CustomerRepository(tx);
      const orders = new OrderRepository(tx);

      const customer = await customers.findById(command.customerId);
      if (!customer) throw new Error(`Unknown customer ${command.customerId}`);

      const order = new Order(crypto.randomUUID(), customer.id, command.lines);
      const total = order.totalWithTaxCents(TAX_RATES[customer.region] ?? 0);
      assertWithinCredit(customer, total);

      await orders.save(order, total);
      await customers.addToBalance(customer.id, total);
      return { orderId: order.id, totalCents: total };
    });
  }
}

// ---- presentation layer ----
interface HttpRequest { body: unknown }
interface HttpResponse { status: number; body: unknown }

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  async post(request: HttpRequest): Promise<HttpResponse> {
    const command = parsePlaceOrder(request.body);
    if (!command) return { status: 400, body: { error: "Invalid order payload" } };
    try {
      const result = await this.orders.placeOrder(command);
      return { status: 201, body: result };
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return { status: 422, body: { error: error.message } };
      throw error;
    }
  }
}

function parsePlaceOrder(body: unknown): PlaceOrderCommand | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { customerId, lines } = body as Record<string, unknown>;
  if (typeof customerId !== "string" || !Array.isArray(lines)) return undefined;
  return { customerId, lines: lines as OrderLine[] };
}
```

जोड़ना स्टार्टअप पर एक बार होता है, और वही एप्लिकेशन परत HTTP कंट्रोलर और एक बैच जॉब दोनों की सेवा करती है:

```typescript
declare const db: Db; // a pooled PostgreSQL client adapted to the Db interface

const orderService = new OrderService(db);
const controller = new OrderController(orderService);

// HTTP entry point
const response = await controller.post({
  body: { customerId: "c-1042", lines: [{ sku: "WIDGET-9", quantity: 3, unitPriceCents: 1_250 }] },
});
console.log(response.status, response.body);

// Nightly reorder job: a second presentation-layer client, same use case
async function runNightlyReorders(reorders: PlaceOrderCommand[]): Promise<void> {
  for (const command of reorders) {
    const { orderId } = await orderService.placeOrder(command);
    console.log(`reorder placed: ${orderId}`);
  }
}
```

बैच जॉब बिना किसी HTTP टाइप के बिज़नेस नियमों का पुनः उपयोग करता है, और टैक्स और क्रेडिट नियम ठीक एक जगह रहते हैं। क्रेडिट जाँच टेस्ट करने के लिए आप सीधे `assertWithinCredit` कॉल करते हैं; उपयोग मामले को टेस्ट करने के लिए आप एक नकली `Db` पास करते हैं।

## कब उपयोग करें

- आप एक यूज़र इंटरफ़ेस, बिज़नेस नियमों और एक डेटाबेस के साथ एक सामान्य बिज़नेस एप्लिकेशन बना रहे हैं, और एक ऐसी संरचना चाहते हैं जिसे हर नया टीम सदस्य पहले से पहचानता है।
- वही बिज़नेस लॉजिक कई प्रवेश बिंदुओं से पहुँचने योग्य होना चाहिए: वेब, API, बैच, मैसेज उपभोक्ता।
- टीमें तकनीकी विशेषज्ञता के अनुसार संगठित हैं और आप उनके बीच साफ़ हस्तांतरण चाहते हैं।
- आप एक परियोजना शुरू कर रहे हैं और अभी नहीं जानते कि डोमेन सीमाएँ कहाँ हैं; परतें जल्दी विघटन मजबूर किए बिना व्यवस्था देती हैं।
- आप एब्स्ट्रैक्शन के प्राकृतिक स्तरों वाला इन्फ्रास्ट्रक्चर बना रहे हैं, जैसे प्रोटोकॉल स्टैक, ऑपरेटिंग सिस्टम, या ड्राइवर।

## कब उपयोग न करें

- एप्लिकेशन एक डेटाबेस पर एक पतला CRUD (create, read, update, delete) रैपर है। पास-थ्रू कोड की चार परतें औपचारिकता जोड़ती हैं और कोई मूल्य नहीं।
- अधिकांश बदलाव फ़ीचर-आकार के हैं और हर परत को काटते हैं। अगर हर टिकट कंट्रोलर, सर्विस, डोमेन और रिपॉज़िटरी को छूता है, तो [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/) या बिज़नेस क्षमता के अनुसार संगठित एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) पर विचार करें।
- डोमेन को डेटाबेस से स्वतंत्र रहना है। पारंपरिक परतीकरण डोमेन को डेटा एक्सेस पर निर्भर बनाता है; [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) या [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/) उस निर्भरता को उलटते हैं।
- थ्रूपुट या विलंब बजट तंग हैं और हर रिक्वेस्ट पर डेटा कई प्रतिनिधित्वों से होकर कॉपी होगा।
- सिस्टम एब्स्ट्रैक्शन के एक स्टैक के बजाय डेटा पर रूपांतरणों की एक धारा है; [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) उस आकार में बेहतर फ़िट होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| समझने में आसान; अधिकांश डेवलपर पहले से आकार जानते हैं | फ़ीचर बदलाव अक्सर हर परत में फैलते हैं |
| अलग एब्स्ट्रैक्शन स्तरों पर चिंताएँ अलग हैं | पास-थ्रू परतें (“sinkhole” कॉल) बिना लॉजिक के बॉयलरप्लेट जोड़ती हैं |
| निचली परतों का कई ऊपरी परतें पुनः उपयोग कर सकती हैं | पारंपरिक रूप बिज़नेस नियमों को स्थायित्व पर निर्भर बनाता है |
| हर परत को नीचे नकली के साथ अपने आप टेस्ट किया जा सकता है | अतिरिक्त मैपिंग और कॉल प्रदर्शन की लागत ले सकते हैं |
| निचली परतों को एक स्थिर इंटरफ़ेस के पीछे बदला जा सकता है | बिज़नेस क्षमता के बजाय तकनीकी भूमिका के अनुसार कोड व्यवस्थित करने को प्रोत्साहित करता है |
| हर परत के लिए विशेषज्ञ टीमों को सपोर्ट करता है | स्वचालित निर्भरता जाँचों के बिना सख़्ती जल्दी क्षीण होती है |

केंद्रीय तनाव तकनीकी विभाजन और डोमेन विभाजन के बीच है। परतें कोड को इस अनुसार समूहित करती हैं कि वह किस प्रकार का काम करता है (रेंडरिंग, समन्वय, भंडारण), जो तकनीकी बदलावों को सस्ता और स्थानीय बनाता है। अधिकांश बिज़नेस बदलाव, हालाँकि, एक क्षमता (वापसी, छूट, शिपिंग) के बारे में होते हैं और सभी परतों को काटते हैं। अगर आपका बदलाव इतिहास दिखाता है कि तकनीकी अदला-बदली दुर्लभ है और फ़ीचर काम हावी है, तो परतें रखें लेकिन उन्हें बिज़नेस मॉड्यूल के भीतर नेस्ट करें, या एक डोमेन-विभाजित शैली पर जाएँ। Richards और Ford विफलता तरीके को “architecture sinkhole” एंटी-पैटर्न कहते हैं: जब अधिकांश रिक्वेस्ट ऐसी परतों से गुज़रती हैं जो कुछ नहीं करतीं, तो परतें बिना कमाए किराया चुका रही हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दिशा को स्वचालित रूप से लागू करें।** अपने लिंटर या बिल्ड में एक निर्भरता नियम का उपयोग करें (उदाहरण के लिए ESLint इम्पोर्ट प्रतिबंध या dependency-cruiser जैसा टूल) ताकि एक कंट्रोलर इम्पोर्ट करने वाला डोमेन मॉड्यूल बिल्ड विफल करे। लागू किए बिना, परतें महीनों में क्षय होती हैं।
- **डोमेन को I/O से मुक्त रखें।** पारंपरिक परतीकरण में भी, SQL और HTTP को डोमेन परत से बाहर रखें। डेटा भीतर पास करें, निर्णय बाहर पाएँ।
- **चुभने वाली एक निर्भरता उलटें।** अगर आप चाहते हैं कि डोमेन अपने रिपॉज़िटरी इंटरफ़ेस का मालिक हो, तो [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) लागू करें: डोमेन इंटरफ़ेस घोषित करता है और डेटा एक्सेस उसे लागू करता है। उस बिंदु पर आप एक [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) की ओर बढ़ गए हैं।
- **एप्लिकेशन परत पर नज़र रखें।** एक [सर्विस लेयर](../सर्विस-लेयर/) को समन्वय करना चाहिए, निर्णय नहीं। जब बिज़नेस नियम सर्विस में घुसते हैं, तो डोमेन परत रक्तहीन हो जाती है।
- **डेटा ट्रांसफ़र ऑब्जेक्ट केवल शीर्ष सीमा पर उपयोग करें।** हर परत सीमा पर मैपिंग कोड को दोगुना करती है। वहाँ मैप करें जहाँ प्रतिनिधित्व वास्तव में बदलता है, आमतौर पर प्रस्तुति किनारे पर।
- **परतें टियर नहीं हैं।** एक तार्किक परत एक कोड सीमा है; एक टियर एक डिप्लॉयमेंट सीमा है। आप चारों परतें एक प्रोसेस में चला सकते हैं, या एक [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/) में प्रस्तुति को एक अलग सर्वर पर बाँट सकते हैं। दोनों निर्णयों को अलग मानें।
- **हर सीवन पर टेस्ट करें।** डोमेन को बिना नकली के यूनिट-टेस्ट करें, एप्लिकेशन परत को एक इन-मेमोरी डेटा परत के साथ टेस्ट करें, और सभी परतों से होकर कुछ शुरू से अंत तक टेस्ट रखें।

## ज्ञात उपयोग

- OSI संदर्भ मॉडल और TCP/IP स्टैक परतदार हैं: हर प्रोटोकॉल परत अपने नीचे वाली की सेवाओं का उपयोग करती है।
- Dijkstra के THE मल्टीप्रोग्रामिंग सिस्टम (1968) ने एक ऑपरेटिंग सिस्टम को परतों के एक सख़्त पदानुक्रम के रूप में व्यवस्थित किया।
- कई एंटरप्राइज़ फ़्रेमवर्क एप्लिकेशन को कंट्रोलर, सर्विस और रिपॉज़िटरी परतों में मार्गदर्शित करते हैं, उदाहरण के लिए `@Controller`, `@Service` और `@Repository` स्टीरियोटाइप के साथ बने Spring एप्लिकेशन।
- ASP.NET Core एप्लिकेशन के लिए Microsoft का मार्गदर्शन Clean Architecture को एक विकल्प के रूप में प्रस्तुत करने से पहले पारंपरिक n-layer आर्किटेक्चर का वर्णन करता है।

## संबंधित पैटर्न

- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे परतीकरण सिस्टम पैमाने पर लागू करता है।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): ऊर्ध्वाधर स्टैक को पोर्ट और एडैप्टर से घिरे एक कोर से बदलता है, ताकि डोमेन किसी पर निर्भर न हो।
- [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) और [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/): भीतर की ओर इशारा करती निर्भरताओं वाली संकेंद्रित परतें, पारंपरिक परतीकरण की डोमेन-पर-डेटाबेस निर्भरता का सीधा उत्तर।
- [सर्विस लेयर](../सर्विस-लेयर/): इस पैटर्न की एप्लिकेशन परत, विस्तार से वर्णित।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): संरचना छोड़े बिना एक अकेली परत निर्भरता उलटने का उपकरण।
- [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/): अक्सर शीर्ष परत का बाकी से अलग मशीन पर भौतिक डिप्लॉयमेंट।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): पहले बिज़नेस क्षमता के अनुसार विभाजित करता है, अक्सर हर मॉड्यूल के भीतर परतों के साथ।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): एक और POSA1 संरचनात्मक पैटर्न, एब्स्ट्रैक्शन स्तरों के बजाय डेटा प्रवाह के आसपास संगठित।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। “Layers” पैटर्न। <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Mark Richards और Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020। परतदार आर्किटेक्चर शैली पर अध्याय, खुली और बंद परतों और sinkhole एंटी-पैटर्न सहित।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 1, “Layering”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “PresentationDomainDataLayering”, martinfowler.com, 2015। <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Edsger W. Dijkstra, “The structure of the 'THE'-multiprogramming system”, *Communications of the ACM* 11(5), 1968। <https://doi.org/10.1145/363095.363143>
- David Garlan और Mary Shaw, “An Introduction to Software Architecture”, Carnegie Mellon University तकनीकी रिपोर्ट CMU-CS-94-166, 1994। परतदार सिस्टम की एक आर्किटेक्चरल शैली के रूप में चर्चा करती है। <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Microsoft, “N-tier architecture style”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Microsoft, “Common web application architectures”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Wikipedia, “Multitier architecture”। <https://en.wikipedia.org/wiki/Multitier_architecture>
