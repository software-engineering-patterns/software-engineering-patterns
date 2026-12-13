---
title: पोल्टरगाइस्ट
slug: पोल्टरगाइस्ट
category: anti-patterns
kind: anti-pattern
summary: बिना वास्तविक स्थिति या ज़िम्मेदारी वाली एक अल्पकालिक class केवल अन्य objects में व्यवहार शुरू करने के लिए दिखती है, फिर गायब हो जाती है, अर्थ जोड़े बिना अप्रत्यक्षता जोड़ते हुए।
aliases:
  - पोल्टरगाइस्ट
  - भूतिया क्लास
  - क्लासों का प्रसार
  - Poltergeist
  - Proliferation of Classes
tags:
  - object-oriented-design
  - indirection
  - unnecessary-abstraction
  - refactoring
related:
  - मिडिल-मैन
  - आलसी-एलिमेंट
  - क्लास-इनलाइन-करें
  - मिडिल-मैन-हटाएँ
  - गॉड-ऑब्जेक्ट
  - एनीमिक-डोमेन-मॉडल
  - कमांड
  - अनुमानित-सामान्यता
---
# पोल्टरगाइस्ट

## सारांश

एक poltergeist एक class है जिसके objects अस्तित्व में आते हैं, कुछ अन्य objects को कार्य में धकेलते हैं, और गायब हो जाते हैं। वे कोई सार्थक स्थिति नहीं रखते, कोई व्यावसायिक नियम के स्वामी नहीं, और केवल इसलिए मौजूद हैं ताकि “कुछ” वास्तविक methods को call करे। हर एक हर उस trace में एक file, एक नाम, और एक hop जोड़ता है जिसे आप पढ़ते हैं, जबकि मायने रखने वाला व्यवहार कहीं और रहता है। जिस भूत के नाम पर इसका नाम है उसकी तरह, आप इसे मुख्य रूप से इसके पीछे छोड़े अव्यवस्था से देखते हैं।

## अन्य नाम

Brown और अन्य *AntiPatterns* (1998) में Poltergeists का वर्णन करते हैं और “क्लासों का प्रसार” (Proliferation of Classes) को वैकल्पिक नामों में सूचीबद्ध करते हैं, जो एक codebase पर प्रभाव को पकड़ता है। उनकी सूची में एक पुराना उपनाम भी शामिल है, “gypsy wagon”, जिसे अब व्यापक रूप से एक अपमानजनक शब्द माना जाता है, और अधिकांश टीमें इससे बचती हैं। बातचीत में आप “पास-थ्रू क्लास” (pass-through classes), “स्टार्टर क्लास” (starter classes), या “किक-ऑफ़ ऑब्जेक्ट” (kick-off objects) सुनेंगे।

## लक्षण

- **चीज़ें शुरू करने के बारे में क्रियाओं से बने नाम।** `OrderProcessingStarter`, `InvoiceGenerationInitiator`, `ShipmentLauncher`, `StartReconciliationProcess`। class नाम एक क्षण का वर्णन करता है, एक अवधारणा का नहीं।
- **बनाया गया, एक बार उपयोग किया, त्यागा गया।** instances एक पंक्ति पर बनाए और अगली पर आह्वान किए जाते हैं, फिर छोड़ दिए जाते हैं। कोई संदर्भ नहीं रखता।
- **कोई वास्तविक स्थिति नहीं।** fields केवल constructor तर्क हैं, संग्रहीत ताकि एक अकेला method उन्हें आगे पास कर सके।
- **केवल एक सार्थक method**, आमतौर पर `start`, `execute`, `run`, या `process`, जो क्रम में अन्य objects के methods call करता है।
- **अनावश्यक नेविगेशन।** object A से B के ज़रिए C तक पहुँचने के लिए मौजूद है, जहाँ A सीधे C को call कर सकता था।
- **क्षणिक संबंध।** class diagrams एक class दिखाते हैं जिसमें हर चीज़ की ओर तीर हैं और किसी से कोई तीर नहीं सिवाय उस एक caller के जो इसे बनाता है।
- **शायद ही कभी अपने आप बदलती है।** एक poltergeist में हर बदलाव उन classes में बदलाव से संचालित होता है जिन्हें यह call करती है।

## कारण

- **object रूप में procedural डिज़ाइन।** Brown और अन्य poltergeists को उन developers तक खोजते हैं जो प्रक्रियाओं में सोचते हैं और हर प्रक्रिया चरण को एक class में बदलते हैं। चरण “fulfillment शुरू करें” `FulfillmentStarter` बन जाता है।
- **ग़लत समझा “एक class, एक काम”।** [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) को “प्रति क्रिया एक class” के रूप में पढ़ा जाता है, हर सुसंगत ज़िम्मेदारी के बजाय हर क्रिया के लिए एक class उत्पन्न करते हुए।
- **प्रत्याशित architecture जो कभी नहीं आया।** किसी ने अपेक्षा की कि start-up चरण बढ़ेगा (queuing, retries, auditing) और पहले से इसके लिए एक class बनाई। यह कभी नहीं बढ़ा। यह एक विशिष्ट आकार में [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **वास्तविक patterns की नक़ल।** [कमांड](../कमांड/), controllers, और coordinators वैध हैं। उनके उद्देश्य के बिना उनके आकार की नक़ल करना ऐसी classes देता है जो एक pattern जैसी दिखती हैं लेकिन वह कुछ नहीं करतीं जो एक pattern करता है।
- **कोड कहाँ रह सकता है इसके बारे में नियम।** एक टीम परिपाटी जैसे “controllers सीधे domain सर्विसों को call नहीं कर सकते” बीच में एक व्यर्थ class को मजबूर कर सकती है।
- **refactoring से बचे अवशेष।** व्यवहार एक class से बाहर चला गया, लेकिन जो class इसे रखती थी वह एक खोल के रूप में रह गई।

## परिणाम

- **उसी व्यवहार के लिए पढ़ने को अधिक।** एक अनुरोध का अनुसरण करने का मतलब अतिरिक्त files खोलना है जिनकी एकमात्र सामग्री एक अग्रेषण call है।
- **ज़िम्मेदारी धुंधली है।** जब व्यवहार एक वास्तविक class और एक भूत के बीच विभाजित है जो इसे “शुरू” करता है, यह अस्पष्ट है कि कौन नियमों का स्वामी है, इसलिए तर्क दोनों में रिसता है।
- **व्यर्थ आवंटन और सेटअप।** आमतौर पर नगण्य, लेकिन hot paths में, अपनी निर्भरता wiring के साथ अल्पकालिक objects बनाना जुड़ता है, और Brown और अन्य संसाधन बर्बादी को एक लागत के रूप में इंगित करते हैं।
- **एक पतला domain model।** व्यवहार जो domain objects पर होना चाहिए उन भूतों में समाप्त होता है जो उनका संचालन करते हैं, model को एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) की ओर धकेलते हुए।
- **भ्रामक डिज़ाइन दस्तावेज़।** diagrams समृद्ध और object-oriented दिखते हैं जबकि वास्तविक डिज़ाइन procedure calls का एक क्रम है।

poltergeist कई संबंधित smells के बीच बैठता है, और जब आप एक सुधार चुनते हैं तो अंतर मायने रखते हैं। एक [मिडिल मैन](../मिडिल-मैन/) एक दीर्घकालिक class है जो अधिकतर प्रत्यायोजित करती है; एक poltergeist अल्पकालिक और क्षणिक है। [आलसी एलिमेंट](../आलसी-एलिमेंट/) कोई भी तत्व है जो अब अपना भार नहीं खींचता; एक poltergeist एक विशिष्ट, पहचानने योग्य प्रकार का lazy element है। एक [कमांड](../कमांड/) object भी अल्पकालिक है, लेकिन यह एक वास्तविक अमूर्तन है: यह एक अनुरोध को data के रूप में पकड़ता है ताकि इसे कतारबद्ध, log, फिर से आज़माया, या पूर्ववत किया जा सके। अगर आपका अल्पकालिक object उनमें से कुछ नहीं करता, तो यह शायद एक poltergeist है। और एक poltergeist कुछ अर्थ में एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) का उलटा है: एक class के सब कुछ करने के बजाय, आपको कुछ नहीं करने वाली कई classes मिलती हैं।

## उदाहरण

एक warehouse सर्विस “order paid” सूचनाओं को संभालती है। हर चरण को एक नेकनीयत टीम द्वारा अपनी class दी गई।

```typescript
type OrderStatus = "paid" | "allocated" | "backordered" | "invoiced";

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerEmail: string; lines: OrderLine[]; status: OrderStatus }

interface Warehouse { allocate(orderId: string, lines: OrderLine[]): Promise<boolean> }
interface Billing { createInvoice(orderId: string): Promise<string> }
interface Notifier { email(to: string, subject: string): Promise<void> }
interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }

export class OrderFulfillmentStarter {
  constructor(private readonly order: Order, private readonly warehouse: Warehouse) {}

  async start(): Promise<boolean> {
    return this.warehouse.allocate(this.order.id, this.order.lines);
  }
}

export class OrderStatusUpdater {
  constructor(private readonly order: Order, private readonly repo: OrderRepository) {}

  async update(status: OrderStatus): Promise<void> {
    this.order.status = status;
    await this.repo.save(this.order);
  }
}

export class InvoiceGenerationInitiator {
  constructor(private readonly orderId: string, private readonly billing: Billing, private readonly notifier: Notifier, private readonly email: string) {}

  async initiate(): Promise<void> {
    const invoiceId = await this.billing.createInvoice(this.orderId);
    await this.notifier.email(this.email, `Invoice ${invoiceId} for order ${this.orderId}`);
  }
}

// Handler: three ghosts appear and vanish per message.
export async function onOrderPaid(orderId: string, deps: {
  repo: OrderRepository; warehouse: Warehouse; billing: Billing; notifier: Notifier;
}): Promise<void> {
  const order = await deps.repo.get(orderId);
  const allocated = await new OrderFulfillmentStarter(order, deps.warehouse).start();
  await new OrderStatusUpdater(order, deps.repo).update(allocated ? "allocated" : "backordered");
  if (allocated) {
    await new InvoiceGenerationInitiator(order.id, deps.billing, deps.notifier, order.customerEmail).initiate();
    await new OrderStatusUpdater(order, deps.repo).update("invoiced");
  }
}
```

तीन classes, किसी के पास अपने आप में मौजूद होने का कारण नहीं। `OrderFulfillmentStarter` एक call अग्रेषित करती है। `OrderStatusUpdater` order के बाहर से एक field set करती है, इसलिए कुछ भी एक caller को आवंटन के बिना “paid” से सीधे “invoiced” पर कूदने से नहीं रोकता। `InvoiceGenerationInitiator` दो calls करने के लिए चार constructor तर्क लेती है। handler पढ़ते हुए, आपको अभी भी पुष्टि करने के लिए हर class खोलनी होगी कि यह और कुछ नहीं करती, और सबसे अधिक मायने रखने वाला नियम (कौन से स्थिति संक्रमण वैध हैं) कहीं नहीं लिखा।

## रीफ़ैक्टर किया गया समाधान

हर poltergeist पर [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) या [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) लागू करें, इसके व्यवहार को वहाँ रखते हुए जहाँ यह होना चाहिए। order की अपनी स्थिति के बारे में तर्क order पर जाता है। सहयोगियों के बीच समन्वय एक स्पष्ट नाम वाली एक application सर्विस में जाता है। कुछ भी नहीं खोता, क्योंकि भूतों ने कभी कुछ नहीं रखा।

```typescript
export class PaidOrder {
  private constructor(private readonly data: Order) {}

  static from(order: Order): PaidOrder {
    if (order.status !== "paid") throw new Error(`Order ${order.id} is ${order.status}, expected paid`);
    return new PaidOrder({ ...order, lines: [...order.lines] });
  }

  get id(): string { return this.data.id; }
  get lines(): readonly OrderLine[] { return this.data.lines; }
  get customerEmail(): string { return this.data.customerEmail; }

  // The order owns its transitions; outsiders cannot set arbitrary statuses.
  allocated(): Order { return { ...this.data, status: "allocated" }; }
  backordered(): Order { return { ...this.data, status: "backordered" }; }
}

export class FulfillmentService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly warehouse: Warehouse,
    private readonly billing: Billing,
    private readonly notifier: Notifier,
  ) {}

  async fulfill(orderId: string): Promise<OrderStatus> {
    const order = PaidOrder.from(await this.repo.get(orderId));

    if (!(await this.warehouse.allocate(order.id, [...order.lines]))) {
      await this.repo.save(order.backordered());
      return "backordered";
    }

    const invoiceId = await this.billing.createInvoice(order.id);
    await this.repo.save({ ...order.allocated(), status: "invoiced" });
    await this.notifier.email(order.customerEmail, `Invoice ${invoiceId} for order ${order.id}`);
    return "invoiced";
  }
}

// Usage: one long-lived service, created once at startup and reused for every message.
declare const repo: OrderRepository, warehouse: Warehouse, billing: Billing, notifier: Notifier;
const fulfillment = new FulfillmentService(repo, warehouse, billing, notifier);
export const onOrderPaidRefactored = (orderId: string) => fulfillment.fulfill(orderId);
```

अब order अपने स्थिति संक्रमणों की रक्षा करता है, एक वास्तविक [डोमेन मॉडल](../डोमेन-मॉडल/) की ओर एक क़दम। सर्विस एक जगह एक सुसंगत कार्यप्रवाह के रूप में पढ़ी जाती है। इसकी निर्भरताएँ एक बार जुड़ी हैं, प्रति संदेश फिर से नहीं बनाई जातीं। ध्यान दें कि refactoring ने classes से अधिक हटाया: इसने लापता नियम भी ठीक किया। fulfillment अब एक order के लिए चलने से मना करता है जो paid नहीं है, कुछ ऐसा जो बिखरे भूत व्यक्त नहीं कर सकते थे क्योंकि उनमें से कोई order का स्वामी नहीं था।

वास्तविक कोड पर काम करने वाले चरण:

1. **उम्मीदवार खोजें।** उन classes को देखें जिनके instances एक ही statement या अगले में बनाए और उपयोग किए जाते हैं, जिनके fields केवल constructor parameters हैं, और जिनके नाम “Starter”, “Initiator”, “Launcher”, या “Process” से शुरू या समाप्त होते हैं।
2. **पूछें कि हर एक गायब होकर क्या खोएगी।** अगर उत्तर “एक नाम के अलावा कुछ नहीं” है, तो इसे inline करें। अगर उत्तर “इस अनुरोध को कतारबद्ध, log, या पूर्ववत करने का मौका” है, तो आपके पास एक [कमांड](../कमांड/) हो सकता है और उस भूमिका को स्पष्ट बनाना चाहिए।
3. **domain व्यवहार को domain object पर ले जाएँ।** स्थिति बदलाव, सत्यापन, और व्युत्पन्न मान उस object पर होने चाहिए जिसकी स्थिति से वे संबंधित हैं। [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) एक उपयोगी मार्गदर्शक है।
4. **समन्वय को एक जगह इकट्ठा करें।** एक application सर्विस या [सर्विस लेयर](../सर्विस-लेयर/) method को ऊपर से नीचे कार्यप्रवाह के रूप में पढ़ा जाना चाहिए।
5. **अति-सुधार न करें।** हर छोटी class को inline करना आपको एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) के साथ छोड़ सकता है। वास्तविक अवधारणाओं को प्रस्तुत करने वाली classes रखें, छोटी वाली भी।

## कब उपयोग करें

अल्पकालिक helper objects कभी-कभी सही उपकरण होते हैं, यही कारण है कि उन्हें भूतों से अलग बताना लाभदायक है:

- **वास्तविक कमांड।** जब एक अनुरोध को सीरियलाइज़, कतारबद्ध, फिर से आज़माया, ऑडिट, या पूर्ववत करना हो, तो इसे पकड़ने वाला एक अल्पकालिक ऑब्जेक्ट [कमांड](../कमांड/) पैटर्न है, एक पोल्टरगाइस्ट नहीं।
- **बिल्डर और पैरामीटर ऑब्जेक्ट।** एक अस्थायी ऑब्जेक्ट जो एक जटिल मान जोड़ता है या तर्कों को समूहित करता है उसका एक उद्देश्य है, भले ही यह संक्षिप्त रूप से जीवित रहे।
- **फ़्रेमवर्क आवश्यकताएँ।** कुछ फ़्रेमवर्क प्रति हैंडलर, जॉब, या रूट एक क्लास माँगते हैं। उन क्लासों को पतला रखें और वास्तविक सेवाओं को प्रत्यायोजित करें।
- **परतों के बीच सीमाएँ जिनकी आपको वास्तव में ज़रूरत है।** एक छोटा एडैप्टर जो एक ट्रांसपोर्ट और डोमेन के बीच अनुवाद करता है लायक हो सकता है अगर यह डोमेन को ट्रांसपोर्ट विवरणों से मुक्त रखे।

## कब उपयोग न करें

- **जब class केवल calls अग्रेषित करती है।** अगर इसे हटाना और लक्ष्य को सीधे call करना कुछ नहीं बदलता, तो इसे हटाएँ।
- **जब यह बाहर से दूसरे object की स्थिति set करती है।** वह तर्क object पर ही होना चाहिए।
- **जब हर नया feature एक और “Starter” class जोड़ता है।** codebase अवधारणाओं के बजाय classes बढ़ा रहा है।
- **जब एक अनुरोध का पता लगाने के लिए कई तुच्छ files खोलनी पड़ती हैं।** पठनीयता poltergeists की मुख्य लागत है, और यह चक्रवृद्धि होती है।
- **जब यह उस लचीलेपन के लिए बनाई गई जिसका किसी ने उपयोग नहीं किया।** सट्टा अप्रत्यक्षता जानी चाहिए; जब एक वास्तविक ज़रूरत दिखे तब आप एक वास्तविक अमूर्तन जोड़ सकते हैं।

## संबंधित पैटर्न

- [मिडिल मैन](../मिडिल-मैन/): एक दीर्घकालिक class जो अधिकतर प्रत्यायोजित करती है; poltergeist इसका अल्पकालिक चचेरा भाई है।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक तत्व की सामान्य smell जो अपनी जगह नहीं कमाता।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) और [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): refactorings जो poltergeists हटाते हैं।
- [कमांड](../कमांड/): एक वैध अल्पकालिक object जो एक अनुरोध पकड़ता है; मुख्य चीज़ जिसकी एक poltergeist नक़ल करता है।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): परिणाम जब भूत classes domain objects से व्यवहार छीन लेती हैं।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): विपरीत असंतुलन, और बहुत आक्रामक रूप से inline करने का ख़तरा।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): कभी न आने वाले भविष्य के लिए जोड़ी गई अप्रत्यक्षता, एक बार-बार कारण।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। एक software विकास anti-pattern के रूप में Poltergeists का मूल वर्णन। <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Middle Man, Lazy Element, Inline Class, और Remove Middle Man। <https://refactoring.com/>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। तुलना के लिए Command पैटर्न।
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996। classes को functions या प्रक्रिया चरणों के बजाय अमूर्तनों के रूप में model करने पर heuristics।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। व्यवहार को domain objects पर रखना और application सर्विसों को पतला रखना।
- Martin Fowler, “Anemic Domain Model”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, “Poltergeist (computer programming)”। <https://en.wikipedia.org/wiki/Poltergeist_(computer_programming)>
