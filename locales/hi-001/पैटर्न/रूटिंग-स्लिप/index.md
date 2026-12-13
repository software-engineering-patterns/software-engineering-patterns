---
title: रूटिंग स्लिप
slug: रूटिंग-स्लिप
category: enterprise-integration
kind: pattern
summary: प्रसंस्करण क़दमों की सूची स्वयं संदेश से जोड़ें, ताकि हर क़दम अपना काम करे और संदेश को slip पर नामित अगले क़दम पर भेजे।
aliases:
  - राउटिंग स्लिप
  - यात्रा-पर्ची
  - Routing Slip
  - Itinerary
tags:
  - messaging
  - routing
  - integration
  - workflow
related:
  - प्रोसेस-मैनेजर
  - डायनेमिक-राउटर
  - रेसिपिएंट-लिस्ट
  - कंटेंट-आधारित-राउटर
  - पाइप-और-फ़िल्टर
  - सागा
  - मैसेज-हिस्ट्री
  - एनवेलप-रैपर
---
# रूटिंग स्लिप

## सारांश

एक routing slip एक संदेश के अंदर, आमतौर पर उसके header में, ढोई प्रसंस्करण क़दमों की एक सूची है। एक router शुरुआत में, एक बार, सूची तय करता है; उसके बाद, हर क़दम अपना काम करता है, स्वयं को पूर्ण चिह्नित करता है, और संदेश को slip पर अगले क़दम पर भेजता है। संदेश की यात्रा देखने वाला कोई केंद्रीय समन्वयक नहीं: योजना संदेश के साथ यात्रा करती है।

## अन्य नाम

यात्रा-कार्यक्रम (itinerary)। उदाहरण के लिए, MassTransit गतिविधियों की नियोजित सूची को itinerary और पूर्ण गतिविधियों के रिकॉर्ड को activity log कहता है।

## उद्देश्य

एक संदेश को प्रसंस्करण क़दमों के एक ऐसे क्रम से route करें जो सिस्टम डिज़ाइन करते समय ज्ञात नहीं और हर संदेश के लिए भिन्न हो सकता है, क्रम को क़दमों में कठोरता से जोड़े बिना और एक ऐसे केंद्रीय घटक के बिना जिसे पूरी यात्रा में शामिल रहना हो।

## समस्या

औद्योगिक पुर्ज़े बेचने वाली एक कंपनी की ऑर्डर ग्रहण pipeline की कल्पना करें। हर ऑर्डर को सत्यापन और मूल्य निर्धारण चाहिए। उससे आगे, यह निर्भर करता है:

- नए ग्राहकों के ऑर्डर को एक धोखाधड़ी जाँच चाहिए।
- विदेश भेजे जाने वाले ऑर्डर को एक निर्यात अनुपालन जाँच चाहिए, और उनमें से कुछ को ख़तरनाक सामान घोषणा भी चाहिए।
- credit शर्तों पर बिज़नेस ग्राहकों को एक credit सीमा जाँच चाहिए; कार्ड ग्राहकों को नहीं।
- कुछ बड़े खाते गोदाम के ऑर्डर देखने से पहले एक कस्टम packing सूची बनवाना चाहते हैं।

आप इसे एक निश्चित श्रृंखला के रूप में बना सकते हैं जहाँ हर क़दम ऑर्डर का निरीक्षण करता है और तय करता है कि वह लागू होता है या नहीं। यह तब तक काम करता है जब तक आप नहीं देखते कि हर क़दम में अब routing लॉजिक है जिसका उसके अपने काम से कोई लेना-देना नहीं, और अनुपालन टीम धोखाधड़ी सर्विस को छुए बिना एक नई जाँच नहीं जोड़ सकती। आप क़दमों को उनके बीच [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) घटकों से जोड़ सकते हैं, लेकिन तब routing ज्ञान एक दर्जन routers में बिखरा है, और कोई उन सभी को trace किए बिना “यह ऑर्डर किन क़दमों से गुज़रेगा?” का उत्तर नहीं दे सकता।

आप जो चाहते हैं वह है route को एक बार, एक जगह, ग्रहण पर आपके पास मौजूद तथ्यों से तय करना, और फिर क़दमों को सरल रहने देना: काम करो, आगे बढ़ाओ।

## संदर्भ और प्रभावी कारक

- **क्रम प्रति संदेश भिन्न होता है।** लागू क़दमों का समूह संदेश सामग्री पर निर्भर है, और संयोजन जल्दी गुणा होते हैं।
- **क़दमों को एक-दूसरे के बारे में नहीं जानना चाहिए।** एक धोखाधड़ी जाँच जो जानती है कि अगला क़दम अनुपालन जाँच है, दूसरे प्रवाह में पुन: उपयोग नहीं की जा सकती।
- **route दृश्यमान होना चाहिए।** operators और auditors किसी भी संदेश के लिए देखना चाहते हैं कि कौन से क़दम नियोजित थे और कौन से चले हैं।
- **केंद्रीय समन्वय की कुछ लागत है।** एक समन्वयक जिसके पास हर संदेश हर क़दम के बाद लौटता है एक hop, एक बाधा, और चलाने को एक stateful घटक जोड़ता है।
- **अधिकांश routes रैखिक हैं।** कई ग्रहण और संवर्धन प्रवाहों में, क़दम एक के बाद एक चलते हैं, और कौन से क़दम लागू होते हैं इसका निर्णय पहले से लिया जा सकता है।
- **चीज़ें बीच में विफल होती हैं।** एक संदेश पाँच में से तीसरे क़दम पर अटक सकता है, और किसी को ध्यान देना और तय करना होगा कि आगे क्या होता है।

## समाधान

प्रवेश बिंदु पर, एक घटक संदेश के लिए यात्रा-कार्यक्रम की गणना करता है और उसे एक routing slip के रूप में जोड़ता है। हर प्रसंस्करण क़दम सामान्य कोड के एक छोटे टुकड़े में लिपटा है जो slip पढ़ता है, क़दम चलाता है, क़दम को पूर्ण के रूप में दर्ज करता है, और संदेश को अगले क़दम के पते पर भेजता है। जब slip ख़ाली होता है, तो अंतिम wrapper संदेश को एक अंतिम गंतव्य पर भेजता है।

प्रतिभागी हैं:

- **Slip बनाने वाला**: आने वाले संदेश का निरीक्षण करता है और यात्रा-कार्यक्रम लिखता है। यह एकमात्र जगह है जो routing नियम जानती है।
- **Routing slip**: क़दम पतों (queue नाम, topics, या endpoint URIs) की एक क्रमबद्ध सूची, अक्सर पूर्ण क़दमों और उनके परिणामों के एक लॉग के साथ जोड़ी।
- **प्रसंस्करण क़दम**: साधारण घटक जो संदेश को रूपांतरित, सत्यापित, या उस पर कार्य करते हैं। वे routing के बारे में कुछ नहीं जानते।
- **Slip router**: हर क़दम के चारों ओर सामान्य wrapper जो slip पढ़ता है और संदेश आगे भेजता है। यह हर क़दम के लिए एक ही कोड है।
- **अंतिम गंतव्य**: जहाँ slip समाप्त होने पर संदेश जाता है, अक्सर slip में ही दिया।

पैटर्न दो पड़ोसियों के बीच बैठता है। एक निश्चित [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) श्रृंखला डिज़ाइन समय पर route तय करती है। एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) रन टाइम पर, पिछला परिणाम देखने के बाद, स्टेट रखने वाली एक केंद्रीय जगह से हर अगला क़दम तय करता है। एक routing slip रन टाइम पर, एक बार, तय करता है, और फिर रास्ते से हट जाता है। क्योंकि slip संदेश में बस डेटा है, यह आपको एक स्वाभाविक [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/) भी देता है: slip का पूर्ण भाग दर्ज करता है कि संदेश कहाँ गया है।

## संरचना

```mermaid
flowchart LR
    In[Incoming order] --> Builder[Slip builder]
    Builder -->|"slip: fraud, credit, pricing"| Fraud[Fraud screen]
    Fraud -->|"slip: credit, pricing"| Credit[Credit check]
    Credit -->|"slip: pricing"| Pricing[Pricing]
    Pricing -->|"slip: empty"| Out[Fulfillment queue]
    Builder -.->|"other order: compliance, pricing"| Compliance[Export compliance]
    Compliance -.-> Pricing
```

slip बनाने वाला हर ऑर्डर से एक अलग यात्रा-कार्यक्रम जोड़ता है। ठोस पथ credit शर्तों पर एक घरेलू ऑर्डर दिखाता है; बिंदीदार पथ एक अंतरराष्ट्रीय कार्ड ऑर्डर दिखाता है। हर क़दम केवल शेष slip देखता है, अपना काम करता है, और संदेश आगे भेजता है। बनाने वाले के अलावा कोई घटक कभी route तय नहीं करता, और कोई क़दम कभी दूसरे क़दम का नाम नहीं लेता।

## उदाहरण

उदाहरण क़दम कोड को routing से मुक्त रखता है। एक `Transport` interface आपके queue client (Amazon SQS, RabbitMQ, Azure Service Bus, या कुछ भी जो एक नामित पते पर भेज सके) का प्रतिनिधित्व करता है।

```typescript
interface Transport {
  send(address: string, message: SlipMessage<unknown>): Promise<void>;
  subscribe(address: string, handler: (message: SlipMessage<unknown>) => Promise<void>): void;
}

interface CompletedStep {
  step: string;
  completedAt: string;
  note?: string;
}

interface RoutingSlip {
  itinerary: string[];        // remaining step addresses, in order
  completed: CompletedStep[]; // what has run so far
  finalDestination: string;
  faultAddress: string;
}

interface SlipMessage<T> {
  messageId: string;
  correlationId: string;
  slip: RoutingSlip;
  body: T;
}

interface Order {
  orderId: string;
  customerId: string;
  isNewCustomer: boolean;
  paymentTerms: "card" | "net30";
  shipToCountry: string;
  hazardousSkus: string[];
  lines: { sku: string; quantity: number }[];
  priceCents?: number;
}
```

slip बनाने वाला एकमात्र जगह है जो नियम जानती है। एक नए बाज़ार के लिए एक क़दम जोड़ने का मतलब इस एक फ़ंक्शन को संपादित करना है:

```typescript
const HOME_COUNTRY = "US";

function planItinerary(order: Order): string[] {
  const steps = ["order.validate"];
  if (order.isNewCustomer) steps.push("order.fraud-screen");
  if (order.paymentTerms === "net30") steps.push("order.credit-check");
  if (order.shipToCountry !== HOME_COUNTRY) {
    steps.push("order.export-compliance");
    if (order.hazardousSkus.length > 0) steps.push("order.dangerous-goods");
  }
  steps.push("order.pricing");
  return steps;
}

async function acceptOrder(transport: Transport, order: Order): Promise<void> {
  const itinerary = planItinerary(order);
  const [first, ...rest] = itinerary;
  const message: SlipMessage<Order> = {
    messageId: crypto.randomUUID(),
    correlationId: order.orderId,
    slip: { itinerary: rest, completed: [], finalDestination: "fulfillment.orders", faultAddress: "order.faults" },
    body: order,
  };
  await transport.send(first, message);
}
```

हर क़दम एक ही सामान्य router से लिपटा है। क़दम फ़ंक्शन एक body प्राप्त करता है और एक (संभवतः बदली) body लौटाता है। यह कभी slip नहीं देखता:

```typescript
type StepResult<T> = { body: T; note?: string };
type Step<T> = (body: T) => Promise<StepResult<T>>;

class StepRejectedError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "StepRejectedError";
  }
}

function runOnSlip<T>(transport: Transport, address: string, step: Step<T>): void {
  transport.subscribe(address, async (raw) => {
    const message = raw as SlipMessage<T>;
    try {
      const { body, note } = await step(message.body);
      const [next, ...remaining] = message.slip.itinerary;
      const forwarded: SlipMessage<T> = {
        ...message,
        messageId: crypto.randomUUID(),
        body,
        slip: {
          ...message.slip,
          itinerary: remaining,
          completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note }],
        },
      };
      await transport.send(next ?? message.slip.finalDestination, forwarded);
    } catch (error) {
      if (!(error instanceof StepRejectedError)) throw error; // let the transport redeliver transient failures
      await transport.send(message.slip.faultAddress, {
        ...message,
        slip: { ...message.slip, completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note: error.reason }] },
      });
    }
  });
}
```

क़दमों को जोड़ना अब नीरस है, जो ठीक बात है:

```typescript
declare const transport: Transport;
declare function creditAvailableCents(customerId: string): Promise<number>;
declare function priceLines(lines: Order["lines"]): Promise<number>;

runOnSlip<Order>(transport, "order.credit-check", async (order) => {
  const available = await creditAvailableCents(order.customerId);
  const estimate = await priceLines(order.lines);
  if (estimate > available) throw new StepRejectedError(`credit limit exceeded by ${estimate - available} cents`);
  return { body: order, note: `credit ok, headroom ${available - estimate} cents` };
});

runOnSlip<Order>(transport, "order.pricing", async (order) => ({
  body: { ...order, priceCents: await priceLines(order.lines) },
}));
```

तीन विवरण मायने रखते हैं। क्षणिक त्रुटियाँ फिर से throw की जाती हैं ताकि transport संदेश को उसी क़दम पर फिर से पहुँचाए, जिसका मतलब है क़दमों को [idempotent](https://en.wikipedia.org/wiki/Idempotence) होना चाहिए ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)। बिज़नेस अस्वीकृतियाँ slip अक्षुण्ण रखते हुए एक fault पते पर जाती हैं, ताकि एक operator ठीक देख सके कि ऑर्डर कितनी दूर पहुँचा। और पूर्ण सूची हर ऑर्डर को मुफ़्त में एक [audit trail](https://en.wikipedia.org/wiki/Audit_trail) देती है।

## कब उपयोग करें

- हर संदेश को क़दमों का एक अलग, अधिकतर रैखिक क्रम चाहिए, और आप वह क्रम ग्रहण पर संदेश से तय कर सकते हैं।
- आप चाहते हैं कि प्रसंस्करण क़दम पुन: प्रयोज्य building blocks हों जो उन प्रवाहों के बारे में कुछ न जानें जिनमें वे भाग लेते हैं।
- आप उन प्रवाहों के लिए एक केंद्रीय, stateful समन्वयक से बचना चाहते हैं जिन्हें उसकी ज़रूरत नहीं।
- auditors या operators को स्वयं संदेश से नियोजित route और हर संदेश की प्रगति देखनी है।
- नए क़दम अक्सर जोड़े जाते हैं, और आप चाहते हैं कि बदलाव एक routing फ़ंक्शन और नए क़दम को छुए।

## कब उपयोग न करें

- अगला क़दम पिछले के परिणाम पर निर्भर है (स्वीकृत या अस्वीकृत, पुनःप्रयास या ऊपर भेजो)। एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें, जो हर परिणाम देखता है और तय करता है।
- क़दमों को समानांतर में चलना चाहिए। एक slip एक क्रम है; fan-out के लिए, एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) या [स्कैटर-गैदर](../स्कैटर-गैदर/) उपयोग करें।
- route हर संदेश के लिए समान है। एक निश्चित [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) श्रृंखला सरल है।
- प्रवाह को लंबी प्रतीक्षा, timers, या मानव स्वीकृति चाहिए। उन्हें उड़ान में संदेशों के अलावा कहीं टिकाऊ स्टेट चाहिए।
- कई टीमें क़दमों की मालिक हैं और एक साझा slip फ़ॉर्मेट और wrapper library पर सहमत नहीं हो सकतीं। पैटर्न हर क़दम के slip का सम्मान करने पर निर्भर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| routing लॉजिक एक जगह, slip बनाने वाले में, रहता है | route ग्रहण पर निश्चित है और मध्यवर्ती परिणामों पर प्रतिक्रिया नहीं दे सकता |
| क़दम सरल, पुन: प्रयोज्य, और एक-दूसरे से अनजान रहते हैं | हर क़दम को एक ही slip-प्रबंधन wrapper चलाना होगा |
| scale करने, चलाने, या उपलब्ध रखने को कोई केंद्रीय समन्वयक नहीं | कोई अकेली जगह नहीं जानती कि सभी उड़ान वाले संदेश कहाँ हैं |
| संदेश अपनी योजना और इतिहास ढोता है | संदेश बढ़ते हैं, और slip header आपके अनुबंध का हिस्सा बन जाता है |
| नए मामलों के लिए क़दम जोड़ना आसान | विफलता प्रबंधन और क्षतिपूर्ति क़दमों में फैले हैं |

केंद्रीय तनाव विकेंद्रीकरण और नियंत्रण के बीच है। एक routing slip समन्वयक हटाता है और क़दमों को प्रवाह से अनजान रखता है, जो throughput और पुन: उपयोग के लिए उत्कृष्ट है। क़ीमत यह है कि एक बार संदेश बनाने वाले को छोड़ दे, कोई उसे नहीं चला रहा। अगर एक प्रवाह को रास्ते में निर्णय, प्रतीक्षा, या अटके संदेशों पर ध्यान देने वाला एक स्पष्ट मालिक चाहिए, तो आप एक process manager का वर्णन कर रहे हैं, और slip को वह काम करने के लिए खींचना चोट पहुँचाएगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जब कर सकें slip को headers में रखें।** यह routing metadata को बिज़नेस डेटा से अलग रखता है। एक [एनवेलप रैपर](../एनवेलप-रैपर/) उसका स्वाभाविक घर है।
- **slip फ़ॉर्मेट का वर्ज़न करें।** हर क़दम उस पर निर्भर है। पहले दिन से एक version फ़ील्ड जोड़ें।
- **अटके संदेशों पर नज़र रखें।** क्योंकि कोई समन्वयक प्रगति ट्रैक नहीं करता, हर क़दम पर correlation ID के साथ एक metric या इवेंट निकालें, और उन ऑर्डर पर alert करें जो एक समय-सीमा के भीतर अंतिम गंतव्य तक नहीं पहुँचे।
- **हल्की शाखाओं को सावधानी से अनुमति दें।** कुछ कार्यान्वयन एक क़दम को शेष slip में अतिरिक्त क़दम डालने देते हैं (उदाहरण के लिए, एक धोखाधड़ी जाँच जो एक हाथ से समीक्षा जोड़ती है)। यह सुविधाजनक है, लेकिन हर ऐसा नियम routing लॉजिक को वापस क़दमों में ले जाता है।
- **क्षतिपूर्ति संभव है।** MassTransit के routing slips (उसकी “Courier” सुविधा) हर पूर्ण गतिविधि के लिए क्षतिपूर्ति डेटा दर्ज करते हैं और जब एक बाद की गतिविधि विफल होती है तो क्षतिपूर्तियाँ उलटे क्रम में चलाते हैं, जो slip को एक विकेंद्रीकृत [सागा](../सागा/) में बदलता है।
- **बनाने वाले को एक शुद्ध फ़ंक्शन के रूप में टेस्ट करें।** `planItinerary` एक ऑर्डर लेता है और एक सूची लौटाता है; टेबल-चालित टेस्ट हर संयोजन सस्ते में कवर करते हैं।

## ज्ञात उपयोग

- अपाचे कैमल एक Routing Slip EIP देता है जो endpoints की सूची एक संदेश header से पढ़ता है।
- मासट्रांज़िट (.NET के लिए) गतिविधियों, एक activity log, और क्षतिपूर्ति के साथ routing slips लागू करता है।
- स्प्रिंग इंटीग्रेशन एक routing slip header सपोर्ट करता है जो उन चैनलों को सूचीबद्ध करता है जिनसे एक संदेश को गुज़रना चाहिए।
- अंतर-कार्यालय डाक और दस्तावेज़ फ़ोल्डरों पर काग़ज़ी routing slips, जिन्होंने पैटर्न को उसका नाम दिया।

## संबंधित पैटर्न

- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): केंद्रीकृत विकल्प जो पिछला परिणाम देखने के बाद हर क़दम तय करता है।
- [डायनेमिक राउटर](../डायनेमिक-राउटर/): रन टाइम पर गंतव्य चुनने का एक और तरीक़ा, एक ऐसे router से जो अपने नियम प्राप्तकर्ताओं से सीखता है।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): एक संदेश को एक साथ कई गंतव्यों पर भेजता है; एक routing slip उसे एक के बाद एक कई गंतव्यों पर भेजता है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): सामग्री से एक hop route करता है; एक slip सभी hops पहले से तय करता है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): पैटर्न का निश्चित-route पूर्वज।
- [सागा](../सागा/): प्रति क़दम क्षतिपूर्ति डेटा वाला एक routing slip एक choreographed saga लागू करने का एक तरीक़ा है।
- [मैसेज हिस्ट्री](../मैसेज-हिस्ट्री/): slip का पूर्ण भाग संदेश के इतिहास का भी काम करता है।
- [एनवेलप रैपर](../एनवेलप-रैपर/): payload के साथ slip ढोने की एक आम जगह।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Routing Slip की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Routing Slip”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RoutingTable.html>
- Apache Camel दस्तावेज़ीकरण, “Routing Slip”। <https://camel.apache.org/components/latest/eips/routingSlip-eip.html>
- MassTransit दस्तावेज़ीकरण, “Routing Slips”। <https://masstransit.io/documentation/concepts/routing-slips>
- Spring Integration संदर्भ, “Routing Slip”। <https://docs.spring.io/spring-integration/reference/router/routing-slip.html>
- Hector Garcia-Molina और Kenneth Salem, “Sagas”, Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987। <https://doi.org/10.1145/38713.38742>
- Microsoft, “Saga distributed transactions pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
