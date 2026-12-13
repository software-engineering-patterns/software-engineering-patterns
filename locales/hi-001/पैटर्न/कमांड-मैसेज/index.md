---
title: कमांड मैसेज
slug: कमांड-मैसेज
category: enterprise-integration
kind: pattern
summary: एक संदेश जो एक विशिष्ट प्राप्तकर्ता से एक कार्य करने को कहता है, ऑपरेशन का नाम और उसके arguments ढोते हुए।
aliases:
  - कमांड मैसेज
  - आदेश संदेश
  - Command Message
tags:
  - messaging
  - integration
  - asynchronous
  - distributed-systems
related:
  - मैसेज
  - डॉक्यूमेंट-मैसेज
  - इवेंट-मैसेज
  - रिक्वेस्ट-रिप्लाई
  - कमांड
  - पॉइंट-टू-पॉइंट-चैनल
  - आइडेम्पोटेंट-रिसीवर
  - सर्विस-एक्टिवेटर
---
# कमांड मैसेज

## सारांश

एक command message एक [मैसेज](../मैसेज/) है जिसका उद्देश्य दूसरे एप्लिकेशन से कुछ करवाना है। यह एक ऑपरेशन का नाम देता है, जैसे “स्टॉक आरक्षित करो” या “रिफ़ंड जारी करो”, और उस ऑपरेशन के लिए ज़रूरी arguments ढोता है। यह एक सीधे कॉल के बजाय एक messaging चैनल पर यात्रा करता है, इसलिए भेजने वाला विश्वसनीय रूप से काम सौंप सकता है तब भी जब प्राप्तकर्ता व्यस्त या ऑफ़लाइन हो।

## उद्देश्य

दूसरे एप्लिकेशन में एक procedure को विश्वसनीय और asynchronous रूप से चलाएँ, कॉल को एक ऐसे संदेश में बदलकर जिसे एक messaging सिस्टम संग्रहीत, पहुँचा, और फिर से आज़मा सके।

## समस्या

आपकी ऑर्डर सर्विस को इन्वेंटरी सर्विस से स्टॉक आरक्षित करवाना है जब एक ग्राहक checkout करता है। स्पष्ट तरीक़ा एक synchronous HTTP कॉल है: `POST /reservations`। यह तब तक काम करता है जब तक इन्वेंटरी सर्विस deploy न हो रही हो, अतिभारित न हो, या थोड़ी देर पहुँच से बाहर न हो। तब checkout विफल होता है, या लटक जाता है, या (और बुरा) इन्वेंटरी सर्विस के वास्तव में आरक्षण कर लेने के बाद time out हो जाता है, और किसी को नहीं पता कि फिर से कोशिश करें या नहीं।

आप HTTP कॉल के चारों ओर retries और timeouts जोड़ सकते हैं, और अगर आप इसे रखते हैं तो आपको जोड़ने चाहिए। लेकिन गहरा मुद्दा यह है कि ऑर्डर सर्विस को केवल आरक्षण का अंततः और विश्वसनीय रूप से होना चाहिए। इसे इन्वेंटरी सर्विस का उसी क्षण चालू होना ज़रूरी नहीं। एक [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) दोनों सर्विस को समय में जोड़ता है: अनुरोध सफल होने के लिए दोनों को चालू, पहुँच योग्य, और तेज़ होना होगा।

Messaging उस समय coupling को हटाती है, लेकिन एक कच्चा संदेश चैनल केवल bytes ले जाता है। अगर आप एक queue पर “ऑर्डर 1042 के बारे में कुछ डेटा” रखते हैं, तो प्राप्तकर्ता को अनुमान लगाना पड़ता है कि आप उसके साथ क्या करवाना चाहते हैं। आपको “कृपया यह विशिष्ट काम करो” कहने का एक तरीक़ा चाहिए, एक ऐसे चैनल के ज़रिए जिसके लिए प्राप्तकर्ता को अभी सुनना ज़रूरी न हो।

## संदर्भ और प्रभावी कारक

- **समय coupling महँगा है।** synchronous कॉल तब विफल होते हैं जब भी कॉल किया गया अनुपलब्ध हो, और उपलब्धता गुणा होती है: 99.9 प्रतिशत पर दो सर्विस आपको साथ में 99.9 प्रतिशत से कम देती हैं।
- **कुछ काम प्रभाव में ठीक एक बार होना चाहिए।** स्टॉक को दो बार आरक्षित करना या एक कार्ड से दो बार शुल्क लेना एक वास्तविक बिज़नेस त्रुटि है, फिर भी messaging सिस्टम आमतौर पर कम से कम एक बार पहुँचाते हैं।
- **भेजने वाला जानता है कि वह क्या चाहता है।** एक इवेंट के विपरीत, एक कमांड भेजने वाले के दृष्टिकोण से इरादा व्यक्त करती है, और भेजने वाला उस अनुरोध की ज़िम्मेदारी लेता है।
- **निर्णय का मालिक प्राप्तकर्ता है।** इन्वेंटरी सर्विस फिर भी एक आरक्षण मना कर सकती है (स्टॉक ख़त्म, अज्ञात गोदाम)। एक कमांड एक अनुरोध है, गारंटी नहीं।
- **परिणाम अक्सर चाहिए।** कई कमांड को अंततः एक उत्तर चाहिए, जो उत्तर चैनल और correlation को खींच लाता है।
- **कमांड बासी हो जाती हैं।** एक “checkout के लिए स्टॉक आरक्षित करो” कमांड जो छह घंटे एक queue में बैठी रहती है, चलने तक बेकार से भी बदतर हो सकती है।

## समाधान

अनुरोध को एक ऐसे संदेश में पैक करें जिसका body (या एक header) ऑपरेशन का नाम देता है और जिसका body arguments ढोता है। इसे एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर भेजें, ताकि ठीक एक उपभोक्ता हर कमांड संसाधित करे। प्राप्त करने वाला एप्लिकेशन संदेश पढ़ता है, ऑपरेशन नाम पर सही handler को dispatch करता है, और काम करता है।

*Enterprise Integration Patterns* में, Gregor Hohpe और Bobby Woolf command message को एक procedure call के messaging समकक्ष के रूप में वर्णित करते हैं, और नोट करते हैं कि messaging सिस्टम का कोई विशेष “command” संदेश टाइप नहीं: एक command message एक सामान्य संदेश है जिसकी सामग्री संयोग से एक कमांड है। भेद आपके डिज़ाइन और नामकरण में रहता है, broker में नहीं। एक SOAP अनुरोध संदेश एक क्लासिक उदाहरण है।

प्रतिभागी हैं:

- **भेजने वाला**: वह एप्लिकेशन जो कार्य करवाना चाहता है। यह कमांड बनाता है और उसे चैनल पर रखता है।
- **Command message**: एक टाइप (ऑपरेशन नाम, आदर्श रूप से वर्ज़न किया), एक अद्वितीय message identifier, arguments, और वैकल्पिक metadata जैसे एक समाप्ति समय और एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) ढोता है।
- **कमांड चैनल**: आमतौर पर प्राप्तकर्ता के स्वामित्व वाली एक point-to-point queue। प्राप्तकर्ता के कई इंस्टेंस इसे [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में साझा कर सकते हैं।
- **प्राप्तकर्ता**: वह एप्लिकेशन जो ऑपरेशन का मालिक है। अक्सर एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) संदेश को एक सामान्य सर्विस मेथड से जोड़ता है।

तीन संदेश प्रकार EIP कैटलॉग साझा करते हैं, और उन्हें इससे अलग बताना मदद करता है कि भेजने वाला क्या अपेक्षा करता है:

- एक command message कहता है “यह करो” और एक मालिक को संबोधित है।
- एक [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/) कहता है “यहाँ कुछ डेटा है” और उसका उपयोग प्राप्तकर्ता पर छोड़ता है।
- एक [इवेंट मैसेज](../इवेंट-मैसेज/) कहता है “यह हुआ” और परवाह नहीं करता कि कौन, अगर कोई, प्रतिक्रिया देता है।

ऑब्जेक्ट स्तर पर वही विचार Gang of Four का [कमांड](../कमांड/) पैटर्न है, जो एक अनुरोध को एक ऑब्जेक्ट में बदलता है। एक command message वही ऑब्जेक्ट है जिसे serialize करके एक प्रक्रिया सीमा के पार भेजा जाता है।

## संरचना

```mermaid
sequenceDiagram
    participant O as Order service (sender)
    participant Q as inventory.commands queue
    participant I as Inventory service (receiver)
    O->>Q: ReserveStock {orderId, lines} + messageId, type, expiresAt
    Note over O: Checkout continues; no waiting on inventory
    Q-->>I: deliver (at least once)
    I->>I: check expiry, deduplicate by messageId
    I->>I: dispatch on type to ReserveStock handler
    I-->>Q: acknowledge
```

ऑर्डर सर्विस इन्वेंटरी सर्विस की कमांड queue पर एक `ReserveStock` कमांड रखती है और आगे बढ़ती है। broker संदेश को तब तक रखता है जब तक एक इन्वेंटरी इंस्टेंस उसे न ले। प्राप्तकर्ता जाँचता है कि कमांड समाप्त नहीं हुई, अगर उसने वही message identifier पहले ही संसाधित किया है तो उसे छोड़ता है, संदेश टाइप पर dispatch करता है, handler चलाता है, और केवल तब संदेश स्वीकार करता है। अगर प्राप्तकर्ता बीच में crash होता है, तो broker फिर से पहुँचाता है।

## उदाहरण

भेजने वाला और प्राप्तकर्ता टाइप्ड कमांड परिभाषाओं का एक छोटा समूह साझा करते हैं। broker क्लाइंट एक इंटरफ़ेस के रूप में घोषित है, क्योंकि पैटर्न वही है चाहे चैनल RabbitMQ, Azure Service Bus, Amazon SQS, या एक JMS queue हो।

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string; // operation name, versioned
  sentAt: string;      // ISO 8601
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<TBody = unknown> {
  headers: MessageHeaders;
  body: TBody;
}

export interface MessageProducer {
  send(channel: string, message: Message): Promise<void>;
}

export interface MessageConsumer {
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Commands are named in the imperative and addressed to one owner.
export interface ReserveStock {
  orderId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number }[];
}

export interface ReleaseStock {
  orderId: string;
  reason: "order-canceled" | "payment-failed";
}

export type InventoryCommand =
  | { type: "inventory.ReserveStock.v1"; body: ReserveStock }
  | { type: "inventory.ReleaseStock.v1"; body: ReleaseStock };

type CommandType = InventoryCommand["type"];
type BodyOf<T extends CommandType> = Extract<InventoryCommand, { type: T }>["body"];

const COMMAND_TYPES: ReadonlySet<string> = new Set<CommandType>([
  "inventory.ReserveStock.v1",
  "inventory.ReleaseStock.v1",
]);

function isCommandType(type: string): type is CommandType {
  return COMMAND_TYPES.has(type);
}

export const INVENTORY_COMMANDS = "inventory.commands";
```

भेजने वाला पक्ष चैनल को एक छोटे टाइप्ड क्लाइंट में लपेटता है ताकि कॉलर ग़लत वर्तनी वाली कमांड न भेज सकें।

```typescript
export class InventoryCommandSender {
  constructor(private readonly producer: MessageProducer) {}

  async send(
    command: InventoryCommand,
    options: { replyTo?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const now = new Date();
    const messageId = crypto.randomUUID();
    await this.producer.send(INVENTORY_COMMANDS, {
      headers: {
        messageId,
        messageType: command.type,
        sentAt: now.toISOString(),
        ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        ...(options.ttlMs
          ? { expiresAt: new Date(now.getTime() + options.ttlMs).toISOString() }
          : {}),
      },
      body: command.body,
    });
    return messageId;
  }
}
```

प्राप्तकर्ता संदेश टाइप पर dispatch करता है। यह समाप्त कमांड गिराता है, अज्ञात टाइप को crash होने के बजाय एक invalid-message चैनल पर route करता है, और डुप्लिकेट को अनदेखा करता है।

```typescript
type HandlerMap = {
  [T in CommandType]: (body: BodyOf<T>, headers: MessageHeaders) => Promise<void>;
};

export interface ProcessedMessageStore {
  has(messageId: string): Promise<boolean>;
  add(messageId: string): Promise<void>;
}

export class InventoryCommandProcessor {
  constructor(
    private readonly handlers: HandlerMap,
    private readonly processed: ProcessedMessageStore,
    private readonly producer: MessageProducer,
    private readonly now: () => number = Date.now,
  ) {}

  async onMessage(message: Message): Promise<void> {
    const { headers } = message;

    if (headers.expiresAt && Date.parse(headers.expiresAt) < this.now()) {
      return; // stale command: acknowledge and drop
    }
    if (!isCommandType(headers.messageType)) {
      await this.producer.send("inventory.invalid", message);
      return;
    }
    if (await this.processed.has(headers.messageId)) {
      return; // redelivery of a command we already handled
    }

    // Validate message.body against the command's schema before this cast in production.
    const handler = this.handlers[headers.messageType] as (
      body: unknown,
      headers: MessageHeaders,
    ) => Promise<void>;
    await handler(message.body, headers);
    await this.processed.add(headers.messageId);
  }
}
```

हर सर्विस में इसे जोड़ना:

```typescript
interface StockLedger {
  reserve(orderId: string, warehouseId: string, lines: ReserveStock["lines"]): Promise<void>;
  release(orderId: string): Promise<void>;
}

declare const broker: MessageProducer & MessageConsumer;
declare const processedStore: ProcessedMessageStore;
declare const stock: StockLedger;

// Inventory service: one owner for these commands.
const processor = new InventoryCommandProcessor(
  {
    "inventory.ReserveStock.v1": (cmd) => stock.reserve(cmd.orderId, cmd.warehouseId, cmd.lines),
    "inventory.ReleaseStock.v1": (cmd) => stock.release(cmd.orderId),
  },
  processedStore,
  broker,
);
broker.subscribe(INVENTORY_COMMANDS, (message) => processor.onMessage(message));

// Order service: ask for a reservation and keep going.
const inventory = new InventoryCommandSender(broker);
await inventory.send(
  {
    type: "inventory.ReserveStock.v1",
    body: { orderId: "ord-1042", warehouseId: "wh-east", lines: [{ sku: "KB-201", quantity: 2 }] },
  },
  { replyTo: "orders.inventory-replies", ttlMs: 15 * 60_000 },
);
```

दो विवरण मायने रखते हैं। `has` फिर `add` क्रम atomic नहीं है: production में, message identifier को स्टॉक बदलाव वाले उसी डेटाबेस ट्रांज़ैक्शन में दर्ज करें, जो [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) पैटर्न है। और उत्तर चैनल वैकल्पिक है: अगर ऑर्डर सर्विस को जानना है कि आरक्षण सफल हुआ या नहीं, तो वह एक return address देती है और इन्वेंटरी सर्विस एक उत्तर के साथ जवाब देती है, जैसा [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) में वर्णित है।

## कब उपयोग करें

- एक सर्विस को दूसरी सर्विस से एक ऐसा कार्य करवाना है जिसकी वह मालिक है, और कार्य भेजने वाले के आगे बढ़ने के बाद पूरा हो सकता है।
- प्राप्तकर्ता कभी-कभी अनुपलब्ध या धीमा हो सकता है, और आप चाहते हैं कि काम विफल होने के बजाय कतार में लगे।
- आप भार समतल करना चाहते हैं: checkout ट्रैफ़िक का एक झोंका एक queue बन जाता है जिसे इन्वेंटरी सर्विस अपनी गति से ख़ाली करती है।
- काम महँगा या लंबा चलने वाला है (रिपोर्ट जनरेशन, वीडियो transcoding, थोक ईमेल) और उसे एक HTTP कनेक्शन खुला नहीं रखना चाहिए।
- आप एक बहु-क़दम प्रक्रिया orchestrate कर रहे हैं, जैसे एक [सागा](../सागा/) orchestrator प्रतिभागियों को बताता है कि आगे क्या करना है।

## कब उपयोग न करें

- कॉलर को एक यूज़र बातचीत जारी रखने के लिए अभी उत्तर चाहिए, और ऑपरेशन तेज़ है। एक timeout के साथ एक सीधा, synchronous कॉल सरल और debug करने में आसान है।
- आप दुनिया को बताना चाहते हैं कि कुछ हुआ और दूसरों को तय करने देना चाहते हैं कि क्या करें। वह एक [इवेंट मैसेज](../इवेंट-मैसेज/) है; उसे एक कमांड के रूप में छिपाना भेजने वाले को हर प्रतिक्रियाकर्ता से जोड़ता है।
- आपको केवल डेटा सौंपना है, और प्राप्तकर्ता तय करता है कि उसे कैसे उपयोग करे। एक [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/) भेजें।
- ऑपरेशन को idempotent नहीं बनाया जा सकता और आप deduplicate नहीं कर सकते, फिर भी broker कम से कम एक बार पहुँचाता है। पहले इसे ठीक करें, वरना आप किसी से दो बार शुल्क ले लेंगे।
- कई प्राप्तकर्ताओं को एक ही अनुरोध पर कार्य करना चाहिए। कमांड का एक मालिक होता है; एक कमांड को कई handlers तक फैलाना आमतौर पर संकेत है कि यह वास्तव में एक इवेंट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| समय coupling हटाता है: कमांड भेजते समय प्राप्तकर्ता का चालू होना ज़रूरी नहीं | भेजने वाला अब तुरंत नहीं जानता कि कार्य सफल हुआ या नहीं |
| broker संग्रहीत करता और फिर से पहुँचाता है, इसलिए क्षणिक विफलताएँ काम नहीं खोतीं | कम-से-कम-एक-बार डिलीवरी idempotent handlers या deduplication को मजबूर करती है |
| queues झोंके सोखती हैं और प्राप्तकर्ताओं को competing consumers के रूप में scale होने देती हैं | चलाने, निगरानी करने, और सुरक्षित करने को एक broker जोड़ता है |
| स्पष्ट, टाइप्ड ऑपरेशन सर्विस के बीच अनुबंध को स्पष्ट बनाते हैं | भेजने वाला और प्राप्तकर्ता एक कमांड शब्दावली साझा करते हैं, coupling का एक रूप |
| orchestration और लंबे चलने वाले काम के लिए स्वाभाविक फ़िट | एक सीधे कॉल के stack trace से debug करना कठिन |

केंद्रीय तनाव विश्वसनीयता और तात्कालिकता के बीच है। एक command message एक तत्काल उत्तर को इस गारंटी के बदले देता है कि अनुरोध अंततः संसाधित होगा, outages के बीच भी। यह एक अच्छा सौदा है जब बिज़नेस कुछ सेकंड के लिए “आरक्षण लंबित” सहन कर सकता है, और एक बुरा जब एक उपयोगकर्ता हाँ या ना की प्रतीक्षा में एक spinner को घूर रहा हो। प्रति ऑपरेशन तय करें, प्रति सिस्टम नहीं: कई टीमें queries के लिए synchronous कॉल और मायने रखने वाले स्टेट बदलावों के लिए command messages उपयोग करती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कमांड का नाम आज्ञार्थ में रखें।** `ReserveStock`, `IssueRefund`, `SendInvoice`। भूतकाल नाम (`StockReserved`) इवेंट के हैं, और उन्हें मिलाना सभी को भ्रमित करता है।
- **टाइप का वर्ज़न करें।** संदेश टाइप में या एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) header में एक वर्ज़न रखें, ताकि प्राप्तकर्ता एक rollout के दौरान पुराने और नए आकार सपोर्ट कर सकें।
- **एक समाप्ति सेट करें।** एक उपयोगकर्ता कार्य से बँधी कमांड जल्दी मूल्य खो देती हैं। एक [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) header broker या प्राप्तकर्ता को उन्हें फेंकने देता है।
- **इनकार को एक सामान्य परिणाम मानें।** “स्टॉक ख़त्म” एक बिज़नेस परिणाम है, exception नहीं। इसे एक उत्तर या एक इवेंट के रूप में भेजें; इसे संदेश को हमेशा के लिए dead-letter queue पर उछालने न दें।
- **विषैले संदेशों को route करें।** बार-बार विफल होने वाली कमांड को सीमित प्रयासों के बाद एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर पहुँचना चाहिए, उसका निदान करने के लिए पर्याप्त headers के साथ।
- **विश्वसनीय रूप से प्रकाशित करें।** अगर भेजने वाला अपना डेटाबेस बदलता है और एक कमांड भेजता है, तो एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें ताकि दोनों अलग न हो सकें।
- **handler को broker के बिना टेस्ट करें।** क्योंकि processor एक सादा `Message` लेता है, unit tests उसे सीधे संदेश दे सकते हैं, डुप्लिकेट और समाप्त वालों सहित।

## ज्ञात उपयोग

- एनसर्विसबस (NServiceBus) अपनी API में कमांड को इवेंट से अलग करता है: कमांड एक तार्किक endpoint पर भेजी जाती हैं, इवेंट सदस्यों को प्रकाशित होते हैं, और डिफ़ॉल्ट रूप से फ़्रेमवर्क एक कमांड प्रकाशित करने या एक इवेंट भेजने के प्रयास को अस्वीकार करता है।
- मासट्रांज़िट (MassTransit) इसी कारण से अलग `Send` (एक विशिष्ट queue पर) और `Publish` (सदस्यों को) ऑपरेशन देता है।
- जकार्ता Messaging (पहले JMS) का अपना कोई कमांड टाइप नहीं; command messages एक queue पर सामान्य संदेश हैं, अक्सर ऑपरेशन का नाम देने वाली एक `JMSType` या कस्टम property के साथ।
- JMS पर SOAP और HTTP पर SOAP अनुरोध संदेश command messages हैं: body एक ऑपरेशन और उसके parameters का नाम देता है।
- इवेंचुएट Tram जैसे Saga फ़्रेमवर्क orchestrators से प्रतिभागी सर्विस को command messages भेजते हैं और एक उत्तर चैनल पर उत्तर प्राप्त करते हैं।

## संबंधित पैटर्न

- [मैसेज](../मैसेज/): सामान्य पैटर्न; एक command message इसके इरादों में से एक है।
- [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/): प्राप्तकर्ता के अपनी समझ से उपयोग करने को डेटा ढोता है, बिना किसी अनुरोधित कार्य के।
- [इवेंट मैसेज](../इवेंट-मैसेज/): किसी भी इच्छुक सदस्य को एक तथ्य घोषित करता है; भेजने वाला कुछ अनुरोध नहीं करता।
- [कमांड](../कमांड/): प्रक्रिया-के-भीतर ऑब्जेक्ट पैटर्न जिसे एक command message एक नेटवर्क के पार serialize करता है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): जब भेजने वाले को एक परिणाम चाहिए तो एक कमांड को एक उत्तर के साथ जोड़ता है।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): कमांड के लिए सामान्य चैनल, ताकि एक प्राप्तकर्ता कार्य करे।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से पहुँचाई कमांड को सुरक्षित बनाता है।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): एक आने वाली कमांड को एक सामान्य सर्विस मेथड से जोड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। पैटर्न का स्रोत। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Command Message”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html>
- Gregor Hohpe, “Message Construction” (command, document, और event messages का परिचय), enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, messaging और sagas पर अध्याय 3 और 4। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Messaging”, microservices.io। <https://microservices.io/patterns/communication-style/messaging.html>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। कमांड को event notifications से अलग करने के लिए उपयोगी। <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, “Asynchronous messaging options”, Azure Architecture Center। Azure messaging सर्विस में कमांड बनाम इवेंट पर चर्चा करता है। <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। ऑब्जेक्ट-स्तरीय Command पैटर्न।
- Wikipedia, “Message-oriented middleware”। <https://en.wikipedia.org/wiki/Message-oriented_middleware>
