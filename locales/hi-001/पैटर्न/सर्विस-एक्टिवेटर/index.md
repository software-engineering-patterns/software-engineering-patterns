---
title: सर्विस एक्टिवेटर
slug: सर्विस-एक्टिवेटर
category: enterprise-integration
kind: pattern
summary: एक पतला messaging endpoint जो एक संदेश प्राप्त करता है, उसे एक application सर्विस पर एक साधारण कॉल में बदलता है, और कोई भी परिणाम एक reply के रूप में वापस भेजता है।
aliases:
  - सर्विस एक्टिवेटर
  - सेवा सक्रियकर्ता
  - Service Activator
tags:
  - messaging
  - endpoints
  - integration
  - decoupling
related:
  - मैसेजिंग-गेटवे
  - चैनल-अडैप्टर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - रिक्वेस्ट-रिप्लाई
  - कमांड-मैसेज
  - सर्विस-लेयर
  - अमान्य-मैसेज-चैनल
  - रिटर्न-एड्रेस
---
# सर्विस एक्टिवेटर

## सारांश

एक Service Activator एक संदेश चैनल को एक सादी application सर्विस से जोड़ता है। यह एक संदेश प्राप्त करता है, डेटा निकालता है, सर्विस को उसी तरह कॉल करता है जैसे कोई और client करता, और, अगर कॉल कुछ लौटाती है, तो परिणाम को एक reply संदेश के रूप में पैक करता है। सर्विस स्वयं कभी नहीं जानती कि उसे messaging के ज़रिए आह्वान किया गया, इसलिए वही कोड HTTP requests, batch jobs, टेस्ट, और queues की सेवा कर सकता है।

## उद्देश्य

एक application को सर्विस के अंदर कोई messaging कोड रखे बिना messaging clients के लिए एक सर्विस उजागर करने दें, ताकि सर्विस को synchronous रूप से, asynchronous रूप से, या अलग messaging तकनीकों से आह्वान किया जा सके।

## समस्या

आपकी inventory टीम के पास एक अच्छी तरह टेस्ट की गई `InventoryService.reserve(sku, quantity, orderId)` method है। storefront इसे HTTP पर कॉल करता है। अब ऑर्डर pipeline, जो एक message broker पर चलती है, को asynchronous रूप से स्टॉक आरक्षित करना है, और एक गोदाम सिस्टम थोड़े अलग envelope के साथ एक अलग queue के ज़रिए आरक्षण commands भेजना चाहता है।

लुभावना शॉर्टकट है `InventoryService` को स्वयं queue से पढ़वाना: constructor में सदस्यता लें, method में JSON parse करें, अंत में स्वीकृति दें। एक महीने के भीतर सर्विस में broker imports, पुनःप्रयास flags, और reply-queue नाम बिज़नेस लॉजिक में मिले हैं। unit टेस्ट को एक नक़ली broker चाहिए। HTTP पथ ऐसे फ़ील्ड ढोने लगता है जो केवल संदेशों के लिए अर्थ रखते हैं। और जब गोदाम integration अपने संदेश फ़ॉर्मेट के साथ आता है, तो आप या तो बिज़नेस method दोहराते हैं या उसे एक दूसरा envelope सिखाते हैं।

वास्तविक ज़रूरत संकरी है: किसी चीज़ को चैनल और सर्विस के बीच बैठना है, हर messaging चिंता का मालिक होना है, और सर्विस को एक साधारण method कॉल के रूप में छोड़ना है।

## संदर्भ और प्रभावी कारक

- **बिज़नेस लॉजिक transport-अज्ञेय होना चाहिए।** एक सर्विस जो केवल एक queue से कॉल होने पर काम करती है उसे टेस्ट और फिर से उपयोग करना कठिन है।
- **messaging की अपनी चिंताएँ हैं।** deserialization, header प्रबंधन, स्वीकृति, reply पता, correlation, त्रुटि routing, और ट्रांज़ैक्शन सभी को एक घर चाहिए।
- **एक सर्विस, कई प्रवेश बिंदु।** एक ही ऑपरेशन HTTP, एक scheduler, और अलग संदेश फ़ॉर्मेट वाले कई चैनलों के ज़रिए आह्वान किया जा सकता है।
- **synchronous सर्विस, asynchronous कॉलर।** सर्विस एक तेज़, स्थानीय method कॉल हो सकती है; कॉलर दूसरे महाद्वीप पर हो सकता है और मिनटों बाद एक उत्तर की अपेक्षा कर सकता है।
- **त्रुटियों के अलग अर्थ हैं।** एक विकृत संदेश एक बिज़नेस अस्वीकृति के समान नहीं, और दोनों में से कोई एक क्षणिक डेटाबेस रुकावट के समान नहीं।
- **पतला अच्छा है, अदृश्य जोखिम भरा।** एक बहुत सामान्य, reflection-आधारित activator कोड बचाता है लेकिन छिपाता है कि कौन से संदेश कौन सी methods कॉल करते हैं।

## समाधान

चैनल और सर्विस के बीच एक Service Activator रखें। activator एक [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/) है जो चार काम करता है:

1. **प्राप्त करें** चैनल से एक संदेश, एक [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) या एक [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) के रूप में।
2. **अनुवाद करें** संदेश को सर्विस के पैरामीटर में, संरचना और टाइप सत्यापित करते हुए।
3. **आह्वान करें** सर्विस को किसी और client की तरह, आमतौर पर एक [सर्विस लेयर](../सर्विस-लेयर/) object पर एक method।
4. **उत्तर दें**, दो-तरफ़ा बातचीत के लिए, वापसी मान को एक reply संदेश में लपेटकर, उसे request के [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) पर भेजकर, और request के [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) को कॉपी करके।

प्रतिभागी हैं:

- **Request चैनल**: जहाँ कॉलर [कमांड मैसेज](../कमांड-मैसेज/) या दस्तावेज़ भेजते हैं।
- **Service Activator**: स्वीकृति और त्रुटि routing सहित सभी messaging विवरणों का मालिक है।
- **सर्विस**: बिना messaging निर्भरताओं के सादा application कोड।
- **Reply चैनल** (वैकल्पिक): जहाँ परिणाम जाते हैं, request द्वारा चुना गया।
- **Invalid Message Channel**: जहाँ activator वे संदेश भेजता है जिनकी वह व्याख्या नहीं कर सकता।

एक activator एक ऑपरेशन से कसकर जुड़ा हो सकता है या कई के लिए एक संदेश टाइप या header पर dispatch कर सकता है। Hohpe और Woolf नोट करते हैं कि यह एक-तरफ़ा (भेजो और भूल जाओ) या दो-तरफ़ा ([रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/)) हो सकता है।

## संरचना

```mermaid
flowchart LR
    C[Client] -->|ReserveStock command| Q[(inventory.commands)]
    Q --> A[Service Activator]
    A -->|reserve sku, qty, orderId| S[InventoryService]
    S -->|Reservation| A
    A -->|reply + correlation id| RQ[(reply channel from message)]
    A -->|unparseable| IQ[(invalid messages)]
    H[HTTP controller] -->|same call| S
```

client request चैनल पर एक command भेजता है और एक header में एक reply चैनल का नाम देता है। activator उसका उपभोग करता है, payload सत्यापित करता है, और `InventoryService` कॉल करता है। यह परिणाम को एक reply में लपेटता है, correlation ID कॉपी करता है, और उसे वहाँ भेजता है जहाँ request ने माँगा। विकृत संदेश invalid message चैनल पर जाते हैं। किनारे पर HTTP controller पर ध्यान दें: यह ठीक उसी सर्विस method को कॉल करता है, जो पूरा मुद्दा है।

## उदाहरण

सर्विस सादा TypeScript है और संदेशों के बारे में कुछ नहीं जानती।

```typescript
export class InsufficientStockError extends Error {
  constructor(public readonly sku: string, public readonly available: number) {
    super(`Only ${available} units of ${sku} available`);
    this.name = "InsufficientStockError";
  }
}

export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(sku: string, quantity: number, orderId: string): Promise<Reservation>;
}
```

activator parsing, dispatching, replies, और त्रुटि routing का मालिक है। broker client एक छोटा interface है ताकि उदाहरण एक उत्पाद से बँधा न हो।

```typescript
interface Message {
  id: string;
  headers: Record<string, string | undefined>;
  body: string;
}

interface Broker {
  consume(queue: string, handler: (m: Message) => Promise<void>): void;
  send(queue: string, message: Omit<Message, "id">): Promise<void>;
}

interface ReserveStockCommand {
  sku: string;
  quantity: number;
  orderId: string;
}

function parseReserveStock(body: string): ReserveStockCommand {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new TypeError("Body must be an object");
  const { sku, quantity, orderId } = data as Record<string, unknown>;
  if (typeof sku !== "string" || typeof orderId !== "string") throw new TypeError("sku and orderId are required");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }
  return { sku, quantity, orderId };
}

export class ReserveStockActivator {
  constructor(
    private readonly broker: Broker,
    private readonly inventory: InventoryService,
    private readonly invalidChannel = "inventory.invalid",
  ) {}

  start(requestQueue: string): void {
    this.broker.consume(requestQueue, (message) => this.handle(message));
  }

  private async handle(message: Message): Promise<void> {
    let command: ReserveStockCommand;
    try {
      command = parseReserveStock(message.body);
    } catch (error) {
      await this.broker.send(this.invalidChannel, {
        headers: { ...message.headers, "x-invalid-reason": String(error), "x-original-id": message.id },
        body: message.body,
      });
      return; // consumed: retrying a malformed message will never help
    }

    const replyTo = message.headers["reply-to"];
    const correlationId = message.headers["correlation-id"] ?? message.id;

    try {
      const reservation = await this.inventory.reserve(command.sku, command.quantity, command.orderId);
      if (replyTo) await this.reply(replyTo, correlationId, "StockReserved", reservation);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        // A business outcome, not a failure: tell the caller.
        if (replyTo) {
          await this.reply(replyTo, correlationId, "StockUnavailable", {
            sku: error.sku,
            available: error.available,
            orderId: command.orderId,
          });
        }
        return;
      }
      throw error; // infrastructure failure: let the broker redeliver
    }
  }

  private reply(queue: string, correlationId: string, type: string, payload: unknown): Promise<void> {
    return this.broker.send(queue, {
      headers: { "correlation-id": correlationId, "message-type": type, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }
}

declare const broker: Broker;
declare const inventoryService: InventoryService;

new ReserveStockActivator(broker, inventoryService).start("inventory.commands");
```

activator परिणामों को तीन खानों में छाँटता है। एक विकृत संदेश [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर जाता है और उपभोग किया जाता है, क्योंकि उसे फिर से पहुँचाने से कभी मदद नहीं मिलेगी। एक बिज़नेस अस्वीकृति, अपर्याप्त स्टॉक, एक सामान्य reply बन जाती है जिस पर ऑर्डर pipeline कार्य कर सकती है। बाक़ी सब कुछ फिर से throw किया जाता है ताकि broker उसे फिर से पहुँचाए और, पर्याप्त प्रयासों के बाद, उसे एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर ले जाए। क्योंकि फिर से डिलीवरी संभव है, `reserve` को `orderId` पर keyed होना चाहिए ताकि एक दूसरी डिलीवरी मौजूदा आरक्षण लौटाए; [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें।

सर्विस को टेस्ट करने के लिए किसी broker की बिल्कुल ज़रूरत नहीं। activator को टेस्ट करने के लिए केवल एक नक़ली `Broker` और एक stub `InventoryService` चाहिए।

## कब उपयोग करें

- आपके पास एक मौजूदा सर्विस है, अक्सर एक [सर्विस लेयर](../सर्विस-लेयर/) में, जिसे messaging के ज़रिए भी पहुँच योग्य होना होगा।
- एक ही ऑपरेशन कई transports या संदेश फ़ॉर्मेट से आह्वान किया जाता है और आप बिज़नेस लॉजिक का एक कार्यान्वयन चाहते हैं।
- आप messaging चिंताएँ (स्वीकृति, replies, correlation, त्रुटि चैनल) एक टेस्ट योग्य जगह में चाहते हैं।
- आप बाद में brokers बदलने या सर्विस को एक अलग hosting मॉडल में चलाने की योजना बनाते हैं, जैसे एक queue से ट्रिगर होने वाला एक serverless फ़ंक्शन।
- उपभोक्ताओं को एक ऐसी सर्विस तक asynchronous पहुँच चाहिए जो आंतरिक रूप से synchronous है।

## कब उपयोग न करें

- जिस application को आपको जोड़ना है वह एक तृतीय-पक्ष सिस्टम है जिसका कोड आप नहीं बदल सकते। उसके लिए एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) चाहिए, जो एक application के मौजूदा API, फ़ाइलों, या डेटाबेस को messaging सिस्टम से जोड़ता है।
- आपका application कॉलर है, messaging पर requests बाहर भेजता है। वह एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) है, activator की दर्पण छवि।
- handler बिना किसी फिर से उपयोग योग्य सर्विस के शुद्ध messaging plumbing है, उदाहरण के लिए एक pipeline में एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) चरण। एक अलग सर्विस परत औपचारिकता होगी।
- एक सामान्य, reflection-चालित activator किसी भी संदेश को किसी भी method को आह्वान करने देगा। वह queue को बिना अनुबंध के एक remote procedure call सतह में बदल देता है; स्पष्ट मैपिंग को प्राथमिकता दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस कोड को messaging निर्भरताओं से मुक्त रखता है | प्रति ऑपरेशन लिखने और बनाए रखने के लिए एक और परत |
| एक सर्विस को HTTP, queues, और batch कॉलरों की सेवा करने देता है | धुंधला करना आसान: समय के साथ activators बिज़नेस नियम जमा करते हैं |
| स्वीकृति, replies, और त्रुटि routing केंद्रीकृत करता है | सामान्य, reflection-आधारित activators छिपाते हैं कि कौन से संदेश क्या कॉल करते हैं |
| सर्विस और activator दोनों को unit टेस्ट करना आसान बनाता है | सर्विस का synchronous हस्ताक्षर बातूनी, बारीक संदेशों को बढ़ावा दे सकता है |
| broker migrations को सुगम बनाता है | त्रुटियों को exceptions और संदेशों के बीच सावधानी से मैप करना होगा |

केंद्रीय तनाव पतलेपन और ज़िम्मेदारी के बीच है। activator जितना संभव हो उतना पतला होना चाहिए ताकि बिज़नेस व्यवहार सर्विस में रहे और हर प्रवेश बिंदु द्वारा साझा हो। फिर भी यह एकमात्र जगह भी है जो एक विकृत संदेश को एक बिज़नेस अस्वीकृति से और एक क्षणिक रुकावट से अलग बता सकती है, और उस वर्गीकरण को ग़लत करना या तो खोए संदेश या अंतहीन फिर से डिलीवरी का कारण बनता है। बिज़नेस निर्णय सर्विस में और messaging निर्णय activator में रखें; अगर आप स्वयं को activator के अंदर ग्राहक स्थिति के बारे में एक `if` लिखते पाएँ, तो उसे हटाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **त्रुटियों को जानबूझकर मैप करें।** तय करें कि कौन से exceptions replies बनते हैं, कौन से invalid message चैनल पर जाते हैं, और कौन से फिर से डिलीवरी ट्रिगर करते हैं। उस मैपिंग को लिखें और टेस्ट करें।
- **ट्रांज़ैक्शन का ध्यान रखें।** अगर सर्विस एक डेटाबेस में लिखती है और activator संदेश की स्वीकृति देता है, तो एक [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/) या एक idempotent सर्विस पर विचार करें ताकि दोनों के बीच एक crash काम को दो बार लागू न करे।
- **संदर्भ स्पष्ट रूप से पास करें।** correlation IDs, tenant IDs, और tracing headers को संदेश headers से सर्विस में एक स्पष्ट संदर्भ object के ज़रिए जाना चाहिए, globals के ज़रिए नहीं।
- **उपभोक्ताओं के साथ scale करें।** एक queue पर कई activator इंस्टेंस चलाना आपको मुफ़्त में [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) देता है, जब तक सर्विस समवर्तिता सहती है।
- **serverless प्लेटफ़ॉर्म activators हैं।** queue-ट्रिगर फ़ंक्शन जैसे Amazon SQS के साथ AWS Lambda या एक Service Bus ट्रिगर के साथ Azure Functions प्राप्ति वाला आधा लागू करते हैं; आपके फ़ंक्शन body को फिर भी एक सादी सर्विस को सौंपना चाहिए।
- **संदेश अनुबंध अलग रखें।** `ReserveStockCommand` को एक संदेश schema के रूप में परिभाषित करें, सर्विस के method पैरामीटर से अलग, ताकि हर एक अपने आप विकसित हो सके।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन का `@ServiceActivator` annotation और `<service-activator>` element हर संदेश के लिए एक bean method आह्वान करते हैं और गैर-null वापसी मानों को output या reply चैनल पर भेजते हैं।
- अपाचे कैमल Service Activator EIP दस्तावेज़ित करता है, एक bean या processor पर routing द्वारा लागू।
- जकार्ता EE (पहले Java EE) के [message-driven beans](https://en.wikipedia.org/wiki/Message-driven_bean) संदेश प्राप्त करते हैं और आमतौर पर बिज़नेस लॉजिक रखने वाले session beans को सौंपते हैं।
- अमेज़न SQS के लिए एडब्ल्यूएस लैम्डा event source mappings और Azure Functions Service Bus ट्रिगर संदेशों को एक फ़ंक्शन तक पहुँचाते हैं जो application कोड कॉल करता है।

## संबंधित पैटर्न

- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): बाहर जाने वाली दर्पण छवि; यह requests भेजने वाले कोड से messaging छिपाता है, जबकि activator उन्हें प्राप्त करने वाले कोड से छिपाता है।
- [चैनल अडैप्टर](../चैनल-अडैप्टर/): एक ऐसे application को एक चैनल से जोड़ता है जिसे आप नियंत्रित नहीं करते; activator एक ऐसी सर्विस जोड़ता है जिसे आप नियंत्रित करते हैं।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) और [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): दो तरीक़े जिनसे एक activator संदेश प्राप्त कर सकता है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/), [रिटर्न एड्रेस](../रिटर्न-एड्रेस/), [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): वे परंपराएँ जिनका एक दो-तरफ़ा activator उत्तर देते समय पालन करता है।
- [कमांड मैसेज](../कमांड-मैसेज/): सामान्य प्रकार का संदेश जिसे एक activator एक method कॉल में बदलता है।
- [सर्विस लेयर](../सर्विस-लेयर/): activator के कॉल का सामान्य लक्ष्य।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ activator वे संदेश भेजता है जिन्हें वह समझ नहीं सकता।
- [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/): कई performers में संदेश वितरित करता है, जो स्वयं activators हो सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”, Service Activator का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Service Activator”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingAdapter.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Service Layer”। <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Service Activator”। <https://docs.spring.io/spring-integration/reference/service-activator.html>
- Apache Camel दस्तावेज़ीकरण, “Service Activator”। <https://camel.apache.org/components/latest/eips/service-activator.html>
- Amazon Web Services, “Using Lambda with Amazon SQS”, AWS Lambda Developer Guide। <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Microsoft, “Azure Service Bus trigger for Azure Functions”, Azure Functions दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger>
- Wikipedia, “Message-driven bean”। <https://en.wikipedia.org/wiki/Message-driven_bean>
