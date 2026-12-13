---
title: एप्लिकेशन सर्विस
slug: एप्लिकेशन-सर्विस
category: domain-driven-design
kind: pattern
summary: domain मॉडल के किनारे पर एक पतली सर्विस जो एक समय में एक use case चलाती है, aggregates load करती है, उन्हें बताती है कि क्या करना है, और परिणाम commit करती है, जबकि व्यावसायिक नियमों को स्वयं से बाहर रखती है।
aliases:
  - एप्लिकेशन सर्विस
  - अनुप्रयोग सेवा
  - यूज़ केस हैंडलर
  - कमांड हैंडलर
  - इंटरैक्टर
  - Application Service
  - Use Case Handler
  - Command Handler
  - Interactor
tags:
  - domain-driven-design
  - application-layer
  - use-cases
  - transactions
related:
  - डोमेन-सर्विस
  - सर्विस-लेयर
  - एग्रीगेट
  - रिपॉज़िटरी
  - यूनिट-ऑफ़-वर्क
  - डोमेन-इवेंट
  - हेक्सागोनल-आर्किटेक्चर
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
---
# एप्लिकेशन सर्विस

## सारांश

एक application सर्विस एक bounded context के एक use case का प्रवेश बिंदु है। यह बाहरी दुनिया से एक अनुरोध प्राप्त करती है, शामिल aggregates load करती है, उनसे काम करने को कहती है, परिणाम को एक transaction के अंदर persist करती है, और कुछ लौटाती है जिसे caller उपयोग कर सके। यह समन्वय करती है; यह निर्णय नहीं लेती। व्यावसायिक नियम domain मॉडल में रहते हैं, इसलिए application सर्विस use case की एक छोटी script की तरह पढ़ती है।

## अन्य नाम

यूज़ केस हैंडलर (Use Case Handler), कमांड हैंडलर (Command Handler, जब हर use case अपने handler के साथ एक command object है), और Robert C. Martin की Clean Architecture शब्दावली में इंटरैक्टर (Interactor)।

## उद्देश्य

हर use case को एक अकेला, स्पष्ट घर दें जो domain मॉडल के चारों ओर तकनीकी कामों (transactions, सुरक्षा, persistence, event प्रकाशन, इनपुट और आउटपुट का अनुवाद) को संभाले ताकि domain objects उनसे मुक्त रह सकें, और ताकि हर adapter (HTTP, संदेश उपभोक्ता, command-line उपकरण, test) सिस्टम को उसी दरवाज़े से चलाए।

## समस्या

एक ऑनलाइन दुकान की कल्पना करें जिसका ऑर्डर तर्क HTTP controllers के अंदर बढ़ा। `POST /orders` handler JSON parse करता है, जाँचता है कि उपयोगकर्ता खाते का स्वामी है, मूल्य खोजता है, मात्राएँ मान्य करता है, कुल की गणना करता है, तीन tables लिखता है, और गोदाम को एक संदेश प्रकाशित करता है। एक वर्ष बाद व्यवसाय एक bulk import जोड़ता है जो एक CSV file से ऑर्डर बनाता है, और एक support उपकरण जो एक ग्राहक की ओर से ऑर्डर देता है। हर नया प्रवेश बिंदु controller का थोड़ा अलग टुकड़ा कॉपी करता है। एक प्रति मुद्रा जाँच भूल जाती है। दूसरी डेटाबेस commit से पहले गोदाम संदेश प्रकाशित करती है, इसलिए एक rolled-back ऑर्डर अभी भी उठाया और पैक किया जाता है।

विपरीत विफलता उतनी ही सामान्य है। समृद्ध domain मॉडलों के बारे में पढ़ चुकी एक टीम सब कुछ `Order` class में धकेलती है, डेटाबेस transaction, अनुमति जाँच, और संदेश broker client सहित। अब ऑर्डर को डेटाबेस के बिना unit test नहीं किया जा सकता, और domain मॉडल उस infrastructure पर निर्भर है जिसे उसे नहीं जानना चाहिए।

जो कमी है वह बीच की एक परत है: एक जगह जो “एक ऑर्डर दें” के कदमों को एक use case के रूप में जानती है, transaction और plumbing की स्वामी है, और हर वास्तविक व्यावसायिक निर्णय मॉडल को सौंपती है।

## संदर्भ और प्रभावी कारक

- **एक use case, कई प्रवेश बिंदु।** वही operation एक वेब API, एक कतार उपभोक्ता, एक निर्धारित job, और tests से trigger होता है। व्यवहार हर मामले में समान होना चाहिए।
- **नियम मॉडल में होते हैं।** domain-driven design ([domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) देखें) व्यावसायिक अपरिवर्तनीयों को entities और aggregates में रखता है, जहाँ वे सर्वव्यापी भाषा में व्यक्त और अलगाव में परखे जाते हैं।
- **किसी को transaction का स्वामी होना होगा।** एक [database transaction](https://en.wikipedia.org/wiki/Database_transaction) को कहीं शुरू और समाप्त होना है, और aggregate को यह नहीं करना चाहिए।
- **सुरक्षा और auditing cross-cutting हैं।** यह जाँचना कि क्या यह caller यह operation कर सकता है एक application चिंता है, आमतौर पर एक domain नियम नहीं।
- **infrastructure बदलने योग्य रहना चाहिए।** repositories, घड़ियाँ, और संदेश प्रकाशक ports हैं; किसी को उनके कार्यान्वयन प्राप्त करने और उन्हें मॉडल से जोड़ने होंगे।
- **पतला अच्छा है, ख़ाली संदिग्ध है।** एक समन्वयक जो व्यावसायिक तर्क उगाता है एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) बन जाता है, और बिना व्यवहार वाला एक मॉडल एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) बन जाता है।

## समाधान

एक application परत बनाएँ जो adapters और domain मॉडल के बीच बैठे। इसे प्रति use case एक method (या एक handler class) दें। हर method एक पहचानने योग्य लय का अनुसरण करता है:

1. एक सादा इनपुट स्वीकार करें, आमतौर पर primitive fields वाला एक command या एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/)।
2. जाँचें कि caller को यह करने की अनुमति है।
3. आवश्यक aggregates [रिपॉज़िटरी](../रिपॉज़िटरी/) से, और domain को चाहिए कोई भी बाहरी डेटा ports के ज़रिए, लाएँ।
4. aggregates पर (या एक [डोमेन सर्विस](../डोमेन-सर्विस/) पर जब एक operation कई objects में फैला हो) इरादा-प्रकट करने वाले methods बुलाएँ।
5. aggregates सहेजें और उनके उठाए [डोमेन इवेंट](../डोमेन-इवेंट/) दर्ज करें, सभी एक transaction के भीतर।
6. एक छोटा परिणाम लौटाएँ, जैसे एक पहचानकर्ता या एक read मॉडल, जीवित aggregate कभी नहीं।

प्रतिभागी हैं:

- **Application सर्विस**: समन्वयक। अपने injected सहयोगियों के अलावा स्थितिहीन।
- **Command या अनुरोध object**: इनपुट, डेटाबेस के बजाय use case के लिए आकारित।
- **Aggregates और domain सर्विसें**: जहाँ हर व्यावसायिक निर्णय लिया जाता है।
- **Ports**: repositories, transaction नियंत्रण, घड़ियों, और outboxes के लिए interfaces, infrastructure परत में लागू।
- **Adapters**: controllers, उपभोक्ता, और tests जो अपनी दुनिया को commands में अनुवाद करते हैं और सर्विस को बुलाते हैं।

यह परीक्षण कि क्या एक पंक्ति application सर्विस में है सरल है: क्या एक domain विशेषज्ञ इसे एक व्यावसायिक नियम के रूप में पहचानेगा? अगर हाँ, तो इसे मॉडल में धकेलें। अगर यह load करने, सहेजने, अधिकृत करने, या अनुवाद करने के बारे में है, तो यह रहता है।

Vaughn Vernon यह भी सलाह देते हैं कि हर application सर्विस method प्रति transaction एक अकेला [एग्रीगेट](../एग्रीगेट/) संशोधित करे और उसके बाद दूसरे aggregates के साथ होने वाली किसी भी चीज़ के लिए domain events उपयोग करे। यह transactions को छोटा और विवाद को कम रखता है।

## संरचना

```mermaid
flowchart LR
    HTTP[HTTP controller] --> AS
    Queue[Queue consumer] --> AS
    Test[Test] --> AS
    AS[Application service] -->|load and save| Repo[(Repository port)]
    AS -->|begin and commit| Tx[Transaction port]
    AS -->|tell| Agg[Aggregate]
    AS -->|append events| Outbox[Outbox port]
    Agg -->|raises| Events[Domain events]
```

हर adapter अपने इनपुट को एक command में बदलता है और उसी application सर्विस method को बुलाता है। सर्विस एक transaction खोलती है, एक repository के ज़रिए aggregate load करती है, aggregate को बताती है कि क्या करना है, उसे सहेजती है, और aggregate द्वारा उठाए events को उसी transaction में एक outbox में जोड़ती है। तीर अंदर की ओर इंगित करते हैं: domain मॉडल सर्विस के बारे में कुछ नहीं जानता, और सर्विस infrastructure को केवल interfaces के ज़रिए जानती है।

## उदाहरण

एक ordering संदर्भ दो use cases उजागर करता है: एक ऑर्डर देना और एक रद्द करना। पहले, एक संक्षिप्त domain मॉडल। ध्यान दें कि व्यावसायिक नियम (कम से कम एक पंक्ति, धनात्मक पूर्ण मात्राएँ, एक मुद्रा) यहाँ रहते हैं।

```typescript
// ---- Domain layer (abridged): business rules live here ----
export type Money = { amountCents: number; currency: "USD" | "EUR" };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPrice: Money }

export type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; totalCents: number; occurredAt: Date }
  | { type: "OrderCanceled"; orderId: string; reason: string; occurredAt: Date };

export class Order {
  private events: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private status: "placed" | "canceled",
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], now: Date): Order {
    if (lines.length === 0) throw new DomainError("An order needs at least one line");
    if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0)) {
      throw new DomainError("Quantities must be positive whole numbers");
    }
    if (new Set(lines.map((l) => l.unitPrice.currency)).size > 1) {
      throw new DomainError("All lines must use one currency");
    }
    const order = new Order(id, customerId, lines, "placed");
    order.events.push({
      type: "OrderPlaced", orderId: id, customerId,
      totalCents: order.total().amountCents, occurredAt: now,
    });
    return order;
  }

  cancel(reason: string, now: Date): void {
    if (this.status === "canceled") return; // canceling twice is harmless
    this.status = "canceled";
    this.events.push({ type: "OrderCanceled", orderId: this.id, reason, occurredAt: now });
  }

  total(): Money {
    const amountCents = this.lines.reduce((sum, l) => sum + l.unitPrice.amountCents * l.quantity, 0);
    return { amountCents, currency: this.lines[0]!.unitPrice.currency };
  }

  pullEvents(): OrderEvent[] {
    const raised = this.events;
    this.events = [];
    return raised;
  }
}

// Ports, implemented in the infrastructure layer
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
export interface PriceList { unitPrice(sku: string): Promise<Money | undefined> }
export interface Outbox { append(events: readonly OrderEvent[]): Promise<void> }
export interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }
export interface Clock { now(): Date }
```

अब application सर्विस। हर method एक छोटी script है: अधिकृत करें, इकट्ठा करें, बताएँ, सहेजें, प्रकाशित करें। इसमें कोई पंक्ति कुल की गणना नहीं करती या तय नहीं करती कि एक ऑर्डर मान्य है या नहीं।

```typescript
// ---- Application layer: one method per use case ----
export interface PlaceOrderCommand { customerId: string; lines: { sku: string; quantity: number }[] }
export interface CancelOrderCommand { orderId: string; reason: string }
export interface Caller { userId: string; roles: readonly string[] }

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}
export class UnknownProductError extends Error {}

export class OrderingService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly prices: PriceList,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async placeOrder(command: PlaceOrderCommand, caller: Caller): Promise<{ orderId: string; totalCents: number }> {
    if (caller.userId !== command.customerId) {
      throw new ForbiddenError("Customers can only place orders for themselves");
    }

    const lines: OrderLine[] = [];
    for (const { sku, quantity } of command.lines) {
      const unitPrice = await this.prices.unitPrice(sku);
      if (!unitPrice) throw new UnknownProductError(sku);
      lines.push({ sku, quantity, unitPrice });
    }

    return this.tx.inTransaction(async () => {
      const order = Order.place(this.orders.nextId(), command.customerId, lines, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
      return { orderId: order.id, totalCents: order.total().amountCents };
    });
  }

  async cancelOrder(command: CancelOrderCommand, caller: Caller): Promise<void> {
    await this.tx.inTransaction(async () => {
      const order = await this.orders.findById(command.orderId);
      if (!order) throw new NotFoundError(command.orderId);
      const allowed = order.customerId === caller.userId || caller.roles.includes("support");
      if (!allowed) throw new ForbiddenError("Not allowed to cancel this order");

      order.cancel(command.reason, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
    });
  }
}
```

अंत में, उसी use case को चलाने वाले दो adapters: एक HTTP handler जो त्रुटियों को status codes पर map करता है, और एक test जो in-memory fakes जोड़ता है।

```typescript
// ---- Adapter: HTTP (framework-neutral) ----
type HttpResponse = { status: number; body: unknown };

export async function postOrder(body: unknown, caller: Caller, service: OrderingService): Promise<HttpResponse> {
  const command = parsePlaceOrderCommand(body); // shape checks only, no business rules
  try {
    return { status: 201, body: await service.placeOrder(command, caller) };
  } catch (error) {
    if (error instanceof DomainError || error instanceof UnknownProductError) {
      return { status: 422, body: { error: error.message } };
    }
    if (error instanceof ForbiddenError) return { status: 403, body: { error: error.message } };
    throw error;
  }
}
declare function parsePlaceOrderCommand(body: unknown): PlaceOrderCommand;

// ---- Adapter: a test with in-memory fakes ----
class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>();
  private sequence = 0;
  nextId(): string { return `ord-${++this.sequence}`; }
  async findById(id: string) { return this.rows.get(id); }
  async save(order: Order) { this.rows.set(order.id, order); }
}

const published: OrderEvent[] = [];
const service = new OrderingService(
  new InMemoryOrders(),
  { unitPrice: async (sku) => (sku === "MUG-01" ? { amountCents: 1200, currency: "USD" } : undefined) },
  { append: async (events) => { published.push(...events); } },
  { inTransaction: (work) => work() },
  { now: () => new Date("2026-03-01T10:00:00Z") },
);

const result = await service.placeOrder(
  { customerId: "c-42", lines: [{ sku: "MUG-01", quantity: 2 }] },
  { userId: "c-42", roles: [] },
);
console.log(result, published.map((e) => e.type)); // { orderId: 'ord-1', totalCents: 2400 } [ 'OrderPlaced' ]
```

test पूरे use case का, अधिकृतीकरण और event प्रकाशन सहित, milliseconds में परीक्षण करता है। unit tests का एक अलग समूह `Order` को सीधे कवर करता है, और कुछ एकीकरण tests वास्तविक repository और transaction runner जाँचते हैं।

## कब उपयोग करें

- आपके bounded context में एक वास्तविक domain मॉडल (व्यवहार वाले aggregates) है और आपको उसके समन्वय के लिए एक साफ़ जगह चाहिए।
- वही operation एक से अधिक adapter से trigger होता है: एक API, एक संदेश उपभोक्ता, एक batch job, एक admin उपकरण।
- आप चाहते हैं कि transactions, अधिकृतीकरण, और event प्रकाशन संगत रूप से संभाले जाएँ, एक परत में जिसे आप ऊपर से नीचे पढ़ सकें।
- आप [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) या एक समान ports-and-adapters शैली उपयोग कर रहे हैं; application सर्विसें inbound ports का स्वाभाविक कार्यान्वयन हैं।
- आप नक़ली infrastructure के साथ पूरे use cases के तेज़ tests चाहते हैं।

## कब उपयोग न करें

- एक table पर सरल create, read, update, और delete screens के लिए, जहाँ कोई सार्थक domain तर्क नहीं। एक डेटा access परत पर एक पतला controller ईमानदार और सस्ता है।
- जब तर्क अधिकतर प्रक्रियात्मक है और आपने जान-बूझकर एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) चुना है। scripts को “application सर्विसों” में लपेटना संरचना जोड़े बिना नाम जोड़ता है।
- शुद्ध queries के लिए। read-पक्ष अनुरोध domain मॉडल को बायपास कर सकते हैं और सीधे एक query सर्विस या read मॉडल पर जा सकते हैं, विशेष रूप से [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) के तहत।
- उन व्यावसायिक नियमों के घर के रूप में जो एक entity पर साफ़-सुथरे फिट नहीं होते। वे एक [डोमेन सर्विस](../डोमेन-सर्विस/) में आते हैं, समन्वयक में नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति use case एक स्पष्ट जगह, खोजने और पढ़ने में आसान | बनाए रखने के लिए एक और परत और types का एक और समूह |
| domain मॉडल transactions, सुरक्षा, और infrastructure से मुक्त रहता है | व्यावसायिक तर्क को अंदर रिसने देना आसान, एक anemic मॉडल बनाते हुए |
| हर adapter को समान व्यवहार मिलता है | commands, aggregates, और परिणामों के बीच mapping दोहरावपूर्ण लग सकती है |
| पूरे use cases in-memory fakes के साथ परखने योग्य हैं | प्रति method चुनी transaction सीमाएँ बहुत मोटी या बहुत बारीक हो सकती हैं |
| अधिकृतीकरण, auditing, और metrics के लिए स्वाभाविक जगह | बड़े संदर्भ फैली हुई सर्विस classes के साथ समाप्त हो सकते हैं |

केंद्रीय तनाव समन्वय और निर्णय के बीच है। application सर्विस को एक use case को अनुक्रमित करने के लिए पर्याप्त ज्ञान चाहिए, और वह ज्ञान आपको “बस एक” शर्त जोड़ने के लिए लुभाता है जो वास्तव में एक व्यावसायिक नियम है। हर ऐसा शॉर्टकट छोटा है, लेकिन साथ में वे domain मॉडल को तब तक खोखला करते हैं जब तक सर्विसें अतिरिक्त औपचारिकता वाली transaction scripts न बन जाएँ। यह पूछकर इसका विरोध करें कि क्या एक domain विशेषज्ञ नियम को पहचानेगा, और सर्विस methods को इतना छोटा रखकर कि एक जोड़ा `if` समीक्षा में अलग दिखे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Application सर्विस बनाम domain सर्विस।** एक [डोमेन सर्विस](../डोमेन-सर्विस/) सर्वव्यापी भाषा में एक व्यावसायिक operation व्यक्त करती है (उदाहरण के लिए, “खातों के बीच धन स्थानांतरित करें”) और मॉडल का हिस्सा है। एक application सर्विस एक use case व्यक्त करती है और कदमों के अलावा उसकी अपनी कोई व्यावसायिक शब्दावली नहीं। अगर आप method को repositories या transactions का उल्लेख किए बिना एक domain विशेषज्ञ को समझा सकें, तो यह संभवतः एक domain सर्विस है।
- **Application सर्विस बनाम Service Layer।** *Patterns of Enterprise Application Architecture* से Martin Fowler की [सर्विस लेयर](../सर्विस-लेयर/) व्यापक विचार है: एक परत जो एक application की सीमा और उसके operations के समूह को परिभाषित करती है। Fowler एक समृद्ध मॉडल पर एक पतले “domain facade” से तर्क रखने वाली एक “operation script” शैली तक एक श्रेणी का वर्णन करते हैं। DDD application सर्विस उस श्रेणी का पतला छोर है।
- **छोटे परिणाम लौटाएँ।** पहचानकर्ता, status मान, या उद्देश्य-निर्मित read मॉडल लौटाएँ। aggregate लौटाना callers को इसे transaction के बाहर संशोधित करने के लिए आमंत्रित करता है।
- **transactions को एक जगह रखें।** या तो application सर्विस सीधे transaction नियंत्रित करती है, या यह एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) या एक decorator को सौंपती है। repositories को अपने आप commit न करने दें।
- **events विश्वसनीय रूप से प्रकाशित करें।** aggregate के उसी transaction में events को एक outbox में लिखना ([ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) देखें) उस क्लासिक bug से बचाता है जहाँ एक ऐसे बदलाव के लिए संदेश भेजा जाता है जो rollback हो गया।
- **objects के रूप में commands।** कई टीमें हर use case को एक command type और एक handler class के रूप में मॉडल करती हैं। यह cross-cutting व्यवहार (logging, पुनः प्रयास, सत्यापन) को decorators या एक [मीडिएटर](../मीडिएटर/) के साथ जोड़ना आसान बनाता है, अधिक files की क़ीमत पर।
- **सत्यापन विभाजन।** इनपुट का आकार (types, आवश्यक fields, string लंबाइयाँ) adapter या command object में जाँचें। व्यावसायिक वैधता मॉडल में जाँचें। application सर्विस को डेटा load करने के लिए जो चाहिए उससे परे इनमें से कुछ भी नहीं करना चाहिए।
- **Idempotency।** संदेशों द्वारा trigger use cases दो बार चल सकते हैं। command में एक idempotency key या एक client-उत्पन्न पहचानकर्ता स्वीकार करें और सर्विस को दोहराव पहचानने दें।

## ज्ञात उपयोग

- वॉन Vernon का *Implementing Domain-Driven Design* के लिए नमूना कोड (IDDD_Samples repository) हर bounded context को domain मॉडल के सामने application सर्विसों के एक `application` package के साथ व्यवस्थित करता है।
- माइक्रोसॉफ़्ट का eShopOnContainers संदर्भ application ordering microservice की application परत को MediatR के ज़रिए dispatch किए command handlers के रूप में लागू करता है, जैसा .NET microservices architecture guide में वर्णित है।
- *Architecture Patterns with Python* (Percival और Gregory) अपना उदाहरण सिस्टम use-case फ़ंक्शनों की एक service layer के इर्द-गिर्द बनाती है जो बाद में संदेश handlers बनते हैं।

## संबंधित पैटर्न

- [डोमेन सर्विस](../डोमेन-सर्विस/): entities में फैले व्यावसायिक operations रखती है; application सर्विस इसे बुलाती है।
- [सर्विस लेयर](../सर्विस-लेयर/): Fowler का अधिक सामान्य पैटर्न जिसका application सर्विस एक पतला, DDD-स्वाद वाला रूप है।
- [एग्रीगेट](../एग्रीगेट/): वह इकाई जिसे एक application सर्विस load, बदलती, और सहेजती है, आदर्श रूप से प्रति transaction एक।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): application सर्विस aggregates कैसे प्राप्त और संग्रहीत करती है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): सर्विस द्वारा नियंत्रित transaction को लागू करने का एक सामान्य तरीक़ा।
- [डोमेन इवेंट](../डोमेन-इवेंट/): aggregates द्वारा उठाया और बदलाव सहेजे जाने के बाद application सर्विस द्वारा प्रकाशित।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): application सर्विसें hexagon के inbound ports लागू करती हैं।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): application सीमा पार करने वाले commands और परिणामों का आकार।

## संदर्भ और आगे पढ़ने के लिए

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 14, “Application”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। परतदार architecture की चर्चा में application परत प्रस्तुत करती है। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Service Layer”। <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Harry Percival और Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, अध्याय 4, “Our First Use Case: Flask API and Service Layer”। <https://www.cosmicpython.com/book/chapter_04_service_layer.html>
- Microsoft, “Designing the microservice application layer and Web API”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-web-api-design>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Vaughn Vernon, IDDD_Samples, GitHub। <https://github.com/VaughnVernon/IDDD_Samples>
