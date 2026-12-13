---
title: डोमेन इवेंट
slug: डोमेन-इवेंट
category: domain-driven-design
kind: pattern
summary: domain में हुई किसी ऐसी चीज़ का एक अपरिवर्तनीय रिकॉर्ड जिसकी domain विशेषज्ञ परवाह करते हैं, भूतकाल में नामित और मॉडल द्वारा उठाया ताकि सिस्टम के दूसरे हिस्से प्रतिक्रिया कर सकें।
aliases:
  - डोमेन इवेंट
  - डोमेन घटना
  - व्यावसायिक घटना
  - Domain Event
  - Business Event
tags:
  - domain-driven-design
  - events
  - eventual-consistency
  - decoupling
related:
  - एग्रीगेट
  - एप्लिकेशन-सर्विस
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - इवेंट-सोर्सिंग
  - इवेंट-मैसेज
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - बाउंडेड-कॉन्टेक्स्ट
  - आइडेम्पोटेंट-रिसीवर
---
# डोमेन इवेंट

## सारांश

एक domain event एक तथ्य को पकड़ता है जिसकी व्यवसाय परवाह करता है, जैसे “invoice paid” या “shipment delayed”, मॉडल में एक object के रूप में। बदलाव करने वाला aggregate event उठाता है; कहीं और के handlers उस पर प्रतिक्रिया करते हैं, उसी bounded context के अंदर या, अनुवाद के बाद, दूसरे संदर्भों में। events छिपे दुष्प्रभावों को सर्वव्यापी भाषा के स्पष्ट, नामित हिस्सों में बदलते हैं।

## अन्य नाम

व्यावसायिक घटना (Business Event)। एक अकेली प्रक्रिया के अंदर तंत्र को कभी-कभी “domain event dispatching” कहा जाता है; एक बार जब एक event एक bounded context पार करता है तो उसे आमतौर पर एक integration event कहा जाता है।

## उद्देश्य

एक domain में होने वाली महत्वपूर्ण चीज़ों को स्पष्ट और प्रथम-श्रेणी बनाएँ, ताकि मॉडल “यह हुआ” कह सके बिना यह जाने कि किसे सुनना है, और ताकि एक बदलाव की प्रतिक्रियाएँ बदलाव करने वाले कोड को छुए बिना जोड़ी, हटाई, या स्थगित की जा सकें।

## समस्या

एक billing टीम एक `Invoice` aggregate की स्वामी है। जब अंतिम भुगतान आता है, तो कई चीज़ें अनुसरण करनी चाहिए: भुगतान अनुस्मारक रुकने चाहिए, ग्राहक का credit hold हटना चाहिए, गोदाम को एक रोका shipment जारी करना चाहिए, और accounting एक ledger प्रविष्टि चाहता है। पहला version वह सब `Invoice.recordPayment` के अंदर, या उसे बुलाने वाली सर्विस के अंदर रखता है। method अब अनुस्मारक scheduler, credit सिस्टम, गोदाम client, और ledger पर निर्भर है। हर नई प्रतिक्रिया का मतलब भुगतान कोड संपादित करना है। “एक भुगतान दर्ज करें” के tests को चार fakes चाहिए। और क्योंकि सब कुछ एक transaction में होता है, एक धीमी गोदाम कॉल invoice पर एक डेटाबेस lock रखती है।

बदतर, व्यावसायिक बातचीत खो जाती है। finance के लोग “जब एक invoice का भुगतान हो जाता है” को एक क्षण के रूप में बात करते हैं जो चीज़ें trigger करता है। कोड में ऐसा कोई क्षण नहीं; इसमें एक method के बीच में दबी एक संख्यात्मक तुलना है, उसके बाद कॉलों की एक सूची।

## संदर्भ और प्रभावी कारक

- **विशेषज्ञ events में बोलते हैं।** “जब एक ऑर्डर ship होता है”, “एक बार policy समाप्त होने पर”, “claim स्वीकृत होने के बाद”। events अक्सर सर्वव्यापी भाषा का सबसे स्पष्ट हिस्सा होते हैं, जैसा [इवेंट स्टॉर्मिंग](../इवेंट-स्टॉर्मिंग/) जैसे अभ्यास दिखाते हैं।
- **aggregates को छोटा और केंद्रित रहना चाहिए।** एक aggregate अपने अपरिवर्तनीयों की रक्षा करता है; उसे दूसरे aggregates या सिस्टमों का संचालन नहीं करना चाहिए।
- **कुछ प्रतिक्रियाएँ संगत होनी चाहिए, अधिकांश को केवल अंततः होना है।** अनुस्मारक रोकना कुछ सेकंड पीछे रह सकता है। कुछ ही चीज़ों को वास्तव में भुगतान के उसी transaction में commit होना है। aggregates के बीच [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) आमतौर पर स्वीकार्य और कहीं सस्ती है।
- **दूसरे bounded contexts को जानना है।** shipping और accounting अपने मॉडलों और release समय-सारणियों के साथ कहीं और रहते हैं।
- **संदेश खो या दोहराए जा सकते हैं।** एक बार events प्रक्रिया छोड़ देते हैं, आप सामान्य वितरित-सिस्टम समस्याओं का सामना करते हैं।
- **अप्रत्यक्षता की एक लागत है।** हर event एक debugger में नियंत्रण प्रवाह का अनुसरण कठिन बनाता है।

## समाधान

हर महत्वपूर्ण घटना को सर्वव्यापी भाषा से एक भूतकाल नाम, एक timestamp, उसे उठाने वाले aggregate की पहचान, और पाठक को यह समझने के लिए आवश्यक डेटा के साथ एक अपरिवर्तनीय event object के रूप में मॉडल करें कि क्या हुआ। aggregate events को अपने स्थिति बदलावों के हिस्से के रूप में दर्ज करता है। बदलाव persist होने के बाद, application परत events को handlers को dispatch करती है।

प्रतिभागी हैं:

- **Domain event**: एक छोटा अपरिवर्तनीय value, एक तथ्य के रूप में नामित (`InvoicePaid`, `PayInvoice` नहीं)। यह एक पहचानकर्ता ले जाता है ताकि handlers दोहराव पहचान सकें।
- **उठाने वाला aggregate**: वह [एग्रीगेट](../एग्रीगेट/) जिसका स्थिति बदलाव event बनाता है। यह तय करता है कि event कब होता है; वह निर्णय एक व्यावसायिक नियम है।
- **संग्राहक**: वह जगह जहाँ events dispatch होने तक प्रतीक्षा करते हैं, आमतौर पर aggregate पर एक सूची जिसे [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/) ख़ाली करती है।
- **Dispatcher**: एक in-process [publish-subscribe](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) तंत्र जो हर event को उसके handlers तक route करता है।
- **Handlers**: कोड जो प्रतिक्रिया करता है, आमतौर पर दूसरे aggregate के विरुद्ध एक और use case चलाकर, या बाहरी दुनिया के लिए event का अनुवाद करके।
- **Outbox और अनुवादक** (संदर्भ-पार डिलीवरी के लिए): एक भंडार जो aggregate के उसी transaction में जाने वाले संदेश सहेजता है, साथ में आंतरिक domain events से स्थिर, versioned integration संदेशों तक एक mapping।

domain events पहले एक मॉडलिंग पैटर्न हैं और दूसरे एक messaging पैटर्न। मॉडलिंग कार्य (उन events को खोजना जिनकी विशेषज्ञ परवाह करते हैं और उन्हें अच्छा नाम देना) मूल्य देता है भले ही हर handler उसी प्रक्रिया में समकालिक रूप से चले।

## संरचना

```mermaid
sequenceDiagram
    participant AS as Application service
    participant Inv as Invoice aggregate
    participant DB as Database (aggregate + outbox)
    participant D as Dispatcher
    participant H as Local handler
    participant Relay as Outbox relay
    AS->>Inv: recordPayment(amount)
    Inv-->>Inv: record PaymentRecorded, InvoicePaid
    AS->>Inv: pullEvents()
    AS->>DB: save invoice, append integration events (one transaction)
    AS->>D: dispatch(events)
    D->>H: InvoicePaid
    Relay->>DB: read unpublished messages
    Relay-->>Relay: publish to broker for other contexts
```

application सर्विस aggregate को बुलाती है, जो स्थिति बदलते समय events दर्ज करता है। सर्विस उन events को इकट्ठा करती है, aggregate को किसी भी जाने वाले integration संदेशों के साथ सहेजती है, और domain events को स्थानीय handlers को dispatch करती है। एक अलग relay प्रक्रिया outbox पंक्तियों को एक संदेश broker पर आगे भेजती है, जहाँ दूसरे bounded contexts उन्हें उपभोग करते हैं।

## उदाहरण

एक billing संदर्भ। `Invoice` हर भुगतान के लिए `PaymentRecorded` और शेष शून्य पर पहुँचने पर `InvoicePaid` उठाता है। यह तय करना कि एक invoice का भुगतान हो गया है aggregate का काम है; उस पर प्रतिक्रिया करना नहीं।

```typescript
// ---- Domain events: immutable, past tense, self-describing ----
interface EventBase {
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly invoiceId: string;
}
export interface PaymentRecorded extends EventBase {
  readonly type: "PaymentRecorded";
  readonly amountCents: number;
}
export interface InvoicePaid extends EventBase {
  readonly type: "InvoicePaid";
  readonly customerId: string;
  readonly totalCents: number;
}
export type InvoiceEvent = PaymentRecorded | InvoicePaid;

// ---- Aggregate: decides when events happen ----
export class Invoice {
  private pending: InvoiceEvent[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly totalCents: number,
    private paidCents = 0,
  ) {}

  get isPaid(): boolean {
    return this.paidCents >= this.totalCents;
  }

  recordPayment(amountCents: number, now: Date): void {
    if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Payment must be a positive amount");
    if (this.isPaid) throw new Error(`Invoice ${this.id} is already paid`);

    this.paidCents += amountCents;
    this.pending.push({ type: "PaymentRecorded", eventId: crypto.randomUUID(), occurredAt: now, invoiceId: this.id, amountCents });

    if (this.isPaid) {
      this.pending.push({
        type: "InvoicePaid", eventId: crypto.randomUUID(), occurredAt: now,
        invoiceId: this.id, customerId: this.customerId, totalCents: this.totalCents,
      });
    }
  }

  pullEvents(): InvoiceEvent[] {
    const raised = this.pending;
    this.pending = [];
    return raised;
  }
}
```

एक छोटा typed dispatcher हर event को उसके type के लिए पंजीकृत handlers तक route करता है। `Extract` helper हर handler को ठीक वह event type देता है जो उसने माँगा।

```typescript
type EventOfType<K extends InvoiceEvent["type"]> = Extract<InvoiceEvent, { type: K }>;
type AnyHandler = (event: InvoiceEvent) => Promise<void>;

export class DomainEventDispatcher {
  private readonly handlers = new Map<InvoiceEvent["type"], AnyHandler[]>();

  on<K extends InvoiceEvent["type"]>(type: K, handler: (event: EventOfType<K>) => Promise<void>): void {
    const list = this.handlers.get(type) ?? [];
    list.push((event) => handler(event as EventOfType<K>));
    this.handlers.set(type, list);
  }

  async dispatch(events: readonly InvoiceEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
    }
  }
}
```

application सर्विस invoice सहेजती है, उसी transaction में outbox में एक अनूदित integration संदेश लिखती है, और फिर domain events को स्थानीय handlers को dispatch करती है। केवल `InvoicePaid` संदर्भ के बाहर प्रकाशित होता है; `PaymentRecorded` आंतरिक रहता है।

```typescript
export interface IntegrationMessage {
  id: string;
  type: string;
  schemaVersion: number;
  occurredAt: string;
  payload: Record<string, unknown>;
}

interface InvoiceRepository { get(id: string): Promise<Invoice>; save(invoice: Invoice): Promise<void> }
interface Outbox { append(messages: readonly IntegrationMessage[]): Promise<void> }
interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }

// The published contract is separate from the internal event shape.
function toIntegrationMessage(event: InvoicePaid): IntegrationMessage {
  return {
    id: event.eventId,
    type: "billing.invoice-paid",
    schemaVersion: 1,
    occurredAt: event.occurredAt.toISOString(),
    payload: { invoiceId: event.invoiceId, customerId: event.customerId, amountCents: event.totalCents },
  };
}

export class PaymentsService {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly dispatcher: DomainEventDispatcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async recordPayment(invoiceId: string, amountCents: number): Promise<void> {
    const events = await this.tx.inTransaction(async () => {
      const invoice = await this.invoices.get(invoiceId);
      invoice.recordPayment(amountCents, this.now());
      const raised = invoice.pullEvents();
      await this.invoices.save(invoice);
      const outgoing = raised.filter((e): e is InvoicePaid => e.type === "InvoicePaid").map(toIntegrationMessage);
      await this.outbox.append(outgoing);
      return raised;
    });
    await this.dispatcher.dispatch(events);
  }
}

// ---- Wiring: reactions are added without touching Invoice ----
interface ReminderSchedule { cancelFor(invoiceId: string): Promise<void> }
declare const reminders: ReminderSchedule;
declare const invoices: InvoiceRepository;
declare const outbox: Outbox;
declare const tx: TransactionRunner;

const dispatcher = new DomainEventDispatcher();
dispatcher.on("InvoicePaid", async (event) => {
  await reminders.cancelFor(event.invoiceId); // idempotent: canceling twice is fine
});
dispatcher.on("PaymentRecorded", async (event) => {
  console.info(`payment of ${event.amountCents} cents on ${event.invoiceId}`);
});

const payments = new PaymentsService(invoices, outbox, tx, dispatcher);
await payments.recordPayment("inv-2026-0042", 12_500);
```

दो डिज़ाइन विकल्प दिखते हैं। पहला, स्थानीय handlers commit के बाद चलते हैं, इसलिए भुगतान कभी इसलिए rollback नहीं होता कि एक अनुस्मारक सर्विस अटक गई; अगर प्रक्रिया commit और dispatch के बीच crash होती है, तो अनुस्मारक देर से या एक आवधिक sweep द्वारा रद्द होता है, जिसे यह व्यवसाय स्वीकार करता है। दूसरा, कुछ भी जिस पर दूसरा संदर्भ निर्भर है outbox से जाता है, इसलिए प्रक्रिया मर जाए तब भी वह खो नहीं सकता।

## कब उपयोग करें

- domain विशेषज्ञ व्यवसाय का वर्णन होने वाली चीज़ों के संदर्भ में करते हैं, और वे क्षण आगे का कार्य trigger करते हैं।
- एक aggregate का बदलाव दूसरे aggregates में बदलाव करवाना चाहिए, और उनके बीच अंततः संगति स्वीकार्य है।
- दूसरे bounded contexts या सर्विसों को स्रोत द्वारा उन्हें सीधे बुलाए बिना बदलावों के बारे में जानना है।
- आप व्यावसायिक शब्दों में क्या और कब हुआ इसका एक audit-अनुकूल रिकॉर्ड चाहते हैं।
- मौजूदा events पर नई प्रतिक्रियाएँ अक्सर जोड़ी जाती हैं, और आप उन्हें event उठाने वाले कोड को संपादित किए बिना जोड़ना चाहते हैं।

## कब उपयोग न करें

- सरल applications के लिए जहाँ एक प्रत्यक्ष method कॉल स्पष्ट है और किसी और को बदलाव की परवाह नहीं। ठीक एक handler वाला एक event जिसे समकालिक रूप से चलना है एक अप्रत्यक्ष फ़ंक्शन कॉल है।
- जब प्रतिक्रिया बदलाव के साथ परमाणु होनी चाहिए और उसी aggregate में रहती है। इसके बजाय इसे aggregate method में रखें।
- एक छिपे command के रूप में। “WelcomeEmailRequested” के रूप में कहा गया “SendWelcomeEmail” अभी भी एक command है; इसे एक के रूप में मॉडल करें।
- जब आपकी टीम अभी प्रक्रियाओं में विश्वसनीय डिलीवरी के लिए infrastructure (outbox relay, broker, idempotent उपभोक्ता) संचालित नहीं कर सकती। in-process events से शुरू करें।
- उच्च-आवृत्ति तकनीकी बदलावों (cache ताज़ा हुआ, पंक्ति अपडेट हुई) के लिए जिनका कोई व्यावसायिक अर्थ नहीं। वे infrastructure सूचनाएँ हैं, domain events नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| व्यावसायिक क्षणों को कोड और बातचीत में स्पष्ट बनाता है | नियंत्रण प्रवाह का अनुसरण और debug करना कठिन बनता है |
| एक बदलाव के स्रोत को उसकी प्रतिक्रियाओं से अलग करता है | events के प्रक्रिया छोड़ने के बाद क्रम, दोहराव, और हानि संभालनी होगी |
| aggregates को छोटा और transactions को छोटा रखता है | अंततः संगति उन उपयोगकर्ताओं और developers को भ्रमित करती है जो तत्काल प्रभाव की अपेक्षा करते हैं |
| प्रत्यक्ष कॉलों के बिना bounded contexts के बीच एकीकरण सक्षम करता है | event schemas अनुबंध बन जाते हैं जिन्हें बदलना कठिन है |
| audit trails, analytics, और बाद में [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) का समर्थन करता है | ऐसे events अधिक उत्पन्न करना आसान जिनका कोई उपयोग नहीं करता |

केंद्रीय तनाव अलगाव और अनुरेखणीयता के बीच है। आप जो हर event जोड़ते हैं वह कारण और प्रभाव के बीच की कड़ी ढीली करता है, जो ठीक वही है जो सिस्टम को विस्तारित करना आसान बनाता है, और ठीक वही जो रात तीन बजे “यह क्यों हुआ?” का उत्तर देना कठिन बनाता है। events को उन तथ्यों तक सीमित करके जिन्हें विशेषज्ञ पहचानते हैं, handler पंजीकरण को एक दृश्यमान जगह रखकर, और trigger करने वाले अनुरोध से हर event और handler तक एक correlation पहचानकर्ता प्रसारित करके संतुलन रखें ताकि traces जुड़े रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Domain event बनाम integration event।** domain events एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के लिए आंतरिक हैं और मॉडल के साथ बदल सकते हैं। integration events, एक broker पर एक [इवेंट मैसेज](../इवेंट-मैसेज/) के रूप में भेजे गए, एक सार्वजनिक अनुबंध हैं। अपनी आंतरिक classes प्रकाशित करने के बजाय, उदाहरण की तरह, उनके बीच स्पष्ट रूप से अनुवाद करें।
- **Domain event बनाम Event Sourcing।** [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) के साथ, events रिकॉर्ड का सिस्टम हैं और aggregate की स्थिति उनसे निकाली जाती है। आप event sourcing के बिना domain events उपयोग कर सकते हैं; अधिकांश सिस्टम करते हैं।
- **पतले या मोटे events।** एक पतला event पहचानकर्ता ले जाता है और उपभोक्ताओं को विवरण के लिए वापस बुलाने देता है। एक मोटा event वह स्थिति ले जाता है जो उपभोक्ताओं को चाहिए, जो [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) है। मोटे events रन टाइम पर युग्मन घटाते हैं और schema से युग्मन बढ़ाते हैं।
- **कब dispatch करें।** commit से पहले dispatch करना handlers को उसी transaction में शामिल होने देता है, जो सरल है लेकिन aggregates को जोड़ता है और locks लंबा करता है। commit के बाद dispatch करना स्रोत के लिए सुरक्षित है लेकिन crash पर प्रतिक्रियाएँ खो सकता है। [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) किसी भी मायने रखने वाली चीज़ के लिए वह अंतर बंद करता है।
- **Idempotent handlers।** प्रक्रियाओं में डिलीवरी कम से कम एक बार है। उपभोक्ताओं को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाने के लिए event पहचानकर्ता उपयोग करें।
- **events का नाम भूतकाल में, domain से रखें।** `InvoicePaid` एक तथ्य है। `InvoiceUpdated` कुछ नहीं कहता; `InvoiceStatusChangedToPaid` कार्यान्वयन रिसाता है।
- **Static dispatch एक जाल है।** Udi Dahan के शुरुआती “Domain Events” लेखों ने entities के अंदर से एक static `DomainEvents.Raise` कॉल उपयोग की। बाद की सहमति, Microsoft के मार्गदर्शन में परिलक्षित, aggregate पर events इकट्ठा करना और उन्हें application परत से dispatch करना है, जो परखना और तर्क करना आसान है।
- **पहले दिन से version करें।** हर integration संदेश पर एक schema version रखें और योगात्मक, पीछे-संगत बदलावों का अनुसरण करें।

## ज्ञात उपयोग

- स्प्रिंग Data `@DomainEvents` annotation और `AbstractAggregateRoot` base class के ज़रिए domain events का समर्थन करता है, जब एक aggregate एक repository के ज़रिए सहेजा जाता है तो events प्रकाशित करता है।
- माइक्रोसॉफ़्ट का eShopOnContainers संदर्भ application aggregates पर domain events उठाता है और सहेजने से पहले उन्हें MediatR के ज़रिए dispatch करता है, जैसा .NET microservices architecture guide में प्रलेखित है।
- जावा के लिए Axon Framework अपना programming मॉडल aggregates द्वारा लागू और event handlers द्वारा संभाले events के इर्द-गिर्द बनाता है।

## संबंधित पैटर्न

- [एग्रीगेट](../एग्रीगेट/): जब उसकी स्थिति एक सार्थक तरीक़े से बदलती है तो domain events उठाता है।
- [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/): use case के बाद events इकट्ठा करती है और उन्हें dispatch या संग्रहीत करती है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): दूसरी सर्विसों को events के प्रकाशन को विश्वसनीय बनाता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): event stream को एक दुष्प्रभाव के बजाय सत्य के स्रोत के रूप में संग्रहीत करता है।
- [इवेंट मैसेज](../इवेंट-मैसेज/): संदर्भों के बीच integration events ले जाने के लिए उपयोग किया messaging पैटर्न।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): event की एक शैली जो उपभोक्ताओं को वापस बुलाने से बचने के लिए पर्याप्त डेटा ले जाती है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जो आंतरिक domain events को प्रकाशित integration events से अलग करती है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उपभोक्ता दोहरी डिलीवरी से कैसे निपटते हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): in-process object-उन्मुख पैटर्न जिससे dispatcher मिलता-जुलता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015। मूल पुस्तक के पैटर्नों में Domain Events जोड़ती है। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 8, “Domain Events”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, “Domain Event”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/DomainEvent.html>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, “Domain events: Design and implementation”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation>
- Chris Richardson, “Pattern: Domain event”, microservices.io। <https://microservices.io/patterns/data/domain-event.html>
- Udi Dahan, “Domain Events - Salvation”, udidahan.com, 2009। <https://udidahan.com/2009/06/14/domain-events-salvation/>
- Mathias Verraes, “Domain Events”, verraes.net, 2014। <https://verraes.net/2014/11/domain-events/>
- Harry Percival और Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, अध्याय 8, “Events and the Message Bus”। <https://www.cosmicpython.com/book/chapter_08_events_and_message_bus.html>
- Spring Data Commons reference, “Publishing Events from Aggregate Roots”। <https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html>
