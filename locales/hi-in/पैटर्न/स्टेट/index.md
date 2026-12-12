---
title: स्टेट
slug: स्टेट
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट को एक स्टेट ऑब्जेक्ट को डेलिगेट करके उसकी आंतरिक स्टेट बदलने पर अपना व्यवहार बदलने दें, ताकि हर स्टेट के नियम शर्तों में बिखरे रहने के बजाय एक साथ रहें।
aliases:
  - स्टेट के लिए ऑब्जेक्ट
  - Objects for States
tags:
  - gof
  - behavioral
  - state-machines
  - polymorphism
related:
  - स्ट्रैटेजी
  - फ़ाइनाइट-स्टेट-मशीन
  - टाइपस्टेट
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - दोहराए-गए-स्विच
  - फ़्लाईवेट
---
# स्टेट

## सारांश

स्टेट किसी ऑब्जेक्ट के मौजूदा मोड पर निर्भर व्यवहार को अलग स्टेट ऑब्जेक्ट में ले जाता है, हर मोड के लिए एक, और ऑब्जेक्ट को उस स्टेट को डेलिगेट करवाता है जो मौजूदा है। मोड बदलने का मतलब है स्टेट ऑब्जेक्ट को बदल देना, इसलिए ऑब्जेक्ट रन टाइम पर अपनी क्लास बदलता हुआ प्रतीत होता है। यह एक ऐसी [फ़ाइनाइट-स्टेट मशीन](https://en.wikipedia.org/wiki/Finite-state_machine) को लागू करने का ऑब्जेक्ट-ओरिएंटेड तरीका है जिसकी स्टेट में वास्तविक व्यवहार हो।

## अन्य नाम

स्टेट के लिए ऑब्जेक्ट (Objects for States), [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक में दिया गया उपनाम।

## उद्देश्य

किसी ऑब्जेक्ट को उसकी आंतरिक स्टेट बदलने पर अपना व्यवहार बदलने देना। ऑब्जेक्ट अपनी क्लास बदलता हुआ प्रतीत होगा।

## समस्या

किसी ऑनलाइन दुकान में एक ऑर्डर एक जीवनचक्र से गुज़रता है: ड्राफ़्ट, भुगतान की प्रतीक्षा, भुगतान हो चुका, भेजा गया, रद्द। आप उसके साथ क्या कर सकते हैं यह इस पर निर्भर करता है कि वह कहाँ है। आप केवल एक ड्राफ़्ट में आइटम जोड़ सकते हैं। आप भुगतान हो चुके ऑर्डर को रद्द कर सकते हैं (और रिफ़ंड देना होगा) लेकिन भेजे गए को नहीं। आप भुगतान केवल तब दर्ज कर सकते हैं जब उसकी अपेक्षा हो।

पहला संस्करण एक स्टेटस स्ट्रिंग संग्रहीत करता है और हर मेथड में उसे जाँचता है:

```typescript
cancel(reason: string): void {
  if (this.status === "shipped") throw new Error("Cannot cancel a shipped order");
  if (this.status === "canceled") return;
  if (this.status === "paid") this.refundDueCents = this.paidCents;
  this.status = "canceled";
  this.cancelReason = reason;
}
```

अब इसे छह ऑपरेशन से गुणा करें। हर मेथड में उन्हीं पाँच वैल्यू पर `if` स्टेटमेंट की अपनी सीढ़ी है, और हर सीढ़ी थोड़ी अलग धारणाएँ बनाती है। जब व्यवसाय एक “आंशिक रूप से भेजा गया” स्टेटस जोड़ता है, तो आपको हर सीढ़ी ढूँढकर अपडेट करनी पड़ती है, और कंपाइलर आपको नहीं बता सकता कि आपसे कौन-सी छूटीं। “भुगतान हो चुका” के नियम पढ़ने का मतलब है हर मेथड पढ़ना और मन में छानना। बग असंभव संक्रमणों के रूप में दिखते हैं (एक रद्द ऑर्डर जो भेज दिया जाता है) क्योंकि कोई एक जगह इस प्रश्न की मालिक नहीं है कि “यहाँ से क्या वैध है?”। यह समय के इर्द-गिर्द संगठित [दोहराए गए स्विच](../दोहराए-गए-स्विच/) स्मेल है।

## संदर्भ और प्रभावी कारक

- **व्यवहार मोड पर निर्भर करता है।** एक ही रिक्वेस्ट का अर्थ ऑब्जेक्ट की मौजूदा स्टेट के आधार पर अलग होता है, या वह अवैध होती है।
- **हर स्टेट के नियम पर्याप्त हैं।** हर स्टेट का अपना सत्यापन, साइड इफ़ेक्ट और अनुमत संक्रमण है, केवल एक अलग लेबल नहीं।
- **स्टेट का सेट बदलता है।** व्यवसाय के विकसित होने के साथ नई स्टेट आती हैं, और हर एक को दूसरों को तोड़े बिना जोड़ा जाना चाहिए।
- **संक्रमण नियंत्रित होने चाहिए।** अवैध संक्रमण असंभव या कम से कम ज़ोरदार होने चाहिए, और वैध संक्रमण एक जगह होने चाहिए।
- **पाठक हर स्टेट के हिसाब से सोचते हैं।** प्रोडक्ट ओनर सिस्टम का वर्णन “जब किसी ऑर्डर का भुगतान हो चुका हो, तो आप ... कर सकते हैं” के रूप में करते हैं और कोड को उसका प्रतिबिंब होना चाहिए।
- **बहुत सारी छोटी क्लासें भी चोट पहुँचाती हैं।** मुट्ठी भर मामूली स्टेट के लिए, हर स्टेट के लिए एक क्लास औपचारिकता है।

## समाधान

एक इंटरफ़ेस (या एब्स्ट्रैक्ट क्लास) परिभाषित करें जो हर स्टेट-निर्भर ऑपरेशन घोषित करे। हर स्टेट के लिए एक क्लास लिखें जो उन ऑपरेशन को उस स्टेट की आवश्यकता अनुसार लागू करे। जिस ऑब्जेक्ट का व्यवहार बदलता है, जिसे कॉन्टेक्स्ट कहा जाता है, वह अपने मौजूदा स्टेट ऑब्जेक्ट का रेफ़रेंस रखता है और हर स्टेट-निर्भर रिक्वेस्ट को उसे आगे भेजता है। जब कोई स्टेट तय करती है कि कॉन्टेक्स्ट को आगे बढ़ना चाहिए, तो वह कॉन्टेक्स्ट को बताती है कि अगली स्टेट कौन-सी है।

प्रतिभागी हैं:

- **कॉन्टेक्स्ट**: वह ऑब्जेक्ट जिसका उपयोग क्लाइंट करते हैं, जैसे `Order`। यह मौजूदा स्टेट और स्टेट के बीच साझा डेटा रखता है, और स्टेट-निर्भर रिक्वेस्ट डेलिगेट करता है।
- **स्टेट**: स्टेट-निर्भर व्यवहार का इंटरफ़ेस, जैसे `OrderState`। एक बेस क्लास डिफ़ॉल्ट “यहाँ अनुमति नहीं” व्यवहार दे सकती है।
- **कंक्रीट स्टेट**: `Draft`, `AwaitingPayment`, `Paid`, `Shipped`, `Canceled`। हर एक केवल वही लागू करती है जो उस स्टेट में वैध है और संक्रमण ट्रिगर करती है।

अगली स्टेट कौन तय करता है, यह एक डिज़ाइन विकल्प है। हर स्टेट को अपना उत्तराधिकारी चुनने देना (जैसा नीचे है) नियमों को स्थानीय रखता है और स्टेट जोड़ना आसान बनाता है, इस क़ीमत पर कि स्टेट एक-दूसरे के बारे में जानती हैं। कॉन्टेक्स्ट को एक संक्रमण टेबल का मालिक बनाना ग्राफ़ को केंद्रीकृत करता है और स्टेट को एक-दूसरे से अनजान रखता है, जो एक टेबल-संचालित [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) के अधिक क़रीब है।

क्लास डायग्राम पर स्टेट बिल्कुल [स्ट्रैटेजी](../स्ट्रैटेजी/) जैसा दिखता है। अंतर उद्देश्य का है और इसका कि बदलाव कौन चलाता है। एक क्लाइंट एक स्ट्रैटेजी चुनता है, और वह ऑब्जेक्ट के जीवन के दौरान शायद ही बदलती है। स्टेट ऑब्जेक्ट एक आंतरिक विवरण हैं जिन्हें कॉन्टेक्स्ट अपने इवेंट के जवाब में स्वयं, अक्सर कई बार, बदलता है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingPayment : checkout
    Draft --> Canceled : cancel
    AwaitingPayment --> Paid : recordPayment
    AwaitingPayment --> Canceled : cancel
    Paid --> Shipped : ship
    Paid --> Canceled : cancel (refund due)
    Shipped --> [*]
    Canceled --> [*]
```

हर बॉक्स एक कंक्रीट स्टेट क्लास है, और हर तीर एक मेथड है जिसे कोई स्टेट `order.transitionTo(next)` कॉल करके लागू करती है। कोई भी मेथड जो किसी स्टेट के बाहर जाने वाले तीरों पर नहीं दिखाया गया, बेस क्लास तक गिरता है और एरर फेंकता है। `Order` कॉन्टेक्स्ट पूरे समय वही ऑब्जेक्ट रहता है; केवल उसका निजी `state` रेफ़रेंस बदलता है।

## उदाहरण

बेस क्लास डिफ़ॉल्ट रूप से हर ऑपरेशन को अवैध बनाती है, इसलिए हर स्टेट केवल वही सूचीबद्ध करती है जिसकी वह अनुमति देती है। स्टेट अपना कोई डेटा नहीं रखतीं, इसलिए हर एक का एक साझा इंस्टेंस काफ़ी है।

```typescript
type OrderStatus = "draft" | "awaiting-payment" | "paid" | "shipped" | "canceled";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

class InvalidTransition extends Error {
  constructor(readonly status: OrderStatus, readonly action: string) {
    super(`Cannot ${action} an order that is ${status}`);
    this.name = "InvalidTransition";
  }
}

abstract class OrderState {
  abstract readonly status: OrderStatus;

  addItem(_order: Order, _item: LineItem): void { this.reject("add items to"); }
  checkout(_order: Order): void { this.reject("check out"); }
  recordPayment(_order: Order, _amountCents: number): void { this.reject("pay for"); }
  ship(_order: Order, _trackingNumber: string): void { this.reject("ship"); }
  cancel(_order: Order, _reason: string): void { this.reject("cancel"); }

  protected reject(action: string): never {
    throw new InvalidTransition(this.status, action);
  }
}

class Draft extends OrderState {
  readonly status = "draft";
  addItem(order: Order, item: LineItem): void {
    if (item.quantity <= 0) throw new RangeError("Quantity must be positive");
    order.items.push(item);
  }
  checkout(order: Order): void {
    if (order.items.length === 0) throw new Error("Cannot check out an empty order");
    order.transitionTo(STATES.awaitingPayment);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class AwaitingPayment extends OrderState {
  readonly status = "awaiting-payment";
  recordPayment(order: Order, amountCents: number): void {
    if (amountCents !== order.totalCents) {
      throw new Error(`Expected ${order.totalCents} cents, received ${amountCents}`);
    }
    order.paidCents = amountCents;
    order.transitionTo(STATES.paid);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Paid extends OrderState {
  readonly status = "paid";
  ship(order: Order, trackingNumber: string): void {
    order.trackingNumber = trackingNumber;
    order.transitionTo(STATES.shipped);
  }
  cancel(order: Order, reason: string): void {
    order.refundDueCents = order.paidCents;
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Shipped extends OrderState {
  readonly status = "shipped";
  // Every operation is rejected; returns are a separate process.
}

class Canceled extends OrderState {
  readonly status = "canceled";
  cancel(): void {
    // Canceling twice is harmless; make it idempotent.
  }
}

const STATES = {
  draft: new Draft(),
  awaitingPayment: new AwaitingPayment(),
  paid: new Paid(),
  shipped: new Shipped(),
  canceled: new Canceled(),
} as const;
```

कॉन्टेक्स्ट हर स्टेट-निर्भर कॉल को आगे भेजता है और हर संक्रमण दर्ज करता है:

```typescript
class Order {
  private state: OrderState = STATES.draft;
  readonly items: LineItem[] = [];
  readonly history: string[] = [];
  paidCents = 0;
  refundDueCents = 0;
  trackingNumber?: string;
  cancelReason?: string;

  constructor(readonly id: string) {}

  get status(): OrderStatus {
    return this.state.status;
  }

  get totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  addItem(item: LineItem): void { this.state.addItem(this, item); }
  checkout(): void { this.state.checkout(this); }
  recordPayment(amountCents: number): void { this.state.recordPayment(this, amountCents); }
  ship(trackingNumber: string): void { this.state.ship(this, trackingNumber); }
  cancel(reason: string): void { this.state.cancel(this, reason); }

  /** For state objects only. */
  transitionTo(next: OrderState): void {
    this.history.push(`${this.state.status} -> ${next.status}`);
    this.state = next;
  }
}

const order = new Order("ord-1042");
order.addItem({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.checkout();
order.recordPayment(4_999);
order.ship("1Z999AA10123456784");

try {
  order.cancel("customer changed their mind");
} catch (error) {
  if (error instanceof InvalidTransition) console.log(error.message);
  // "Cannot cancel an order that is shipped"
}

console.log(order.status);  // "shipped"
console.log(order.history); // ["draft -> awaiting-payment", "awaiting-payment -> paid", "paid -> shipped"]
```

भुगतान हो चुके ऑर्डर के हर नियम को पढ़ने के लिए, आप एक क्लास खोलते हैं। एक “आंशिक रूप से भेजा गया” स्टेट जोड़ने के लिए, आप एक नई क्लास लिखते हैं और उन एक या दो स्टेट को बदलते हैं जो उस तक ले जाती हैं। और कुछ नहीं हिलता।

जब स्टेट “कौन-से संक्रमण वैध हैं” से आगे कोई व्यवहार नहीं रखतीं, तो एक डेटा-संचालित टेबल हल्का साधन है, और यह जानना सार्थक है कि रेखा कहाँ है:

```typescript
type OrderEvent = "checkout" | "pay" | "ship" | "cancel";

const transitions: Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>> = {
  draft: { checkout: "awaiting-payment", cancel: "canceled" },
  "awaiting-payment": { pay: "paid", cancel: "canceled" },
  paid: { ship: "shipped", cancel: "canceled" },
  shipped: {},
  canceled: {},
};

function next(status: OrderStatus, event: OrderEvent): OrderStatus {
  const target = transitions[status][event];
  if (!target) throw new Error(`${event} is not allowed when ${status}`);
  return target;
}
```

टेबल पूरा ग्राफ़ एक स्क्रीन पर दिखाती है। स्टेट पैटर्न तब अपनी जगह कमाता है जब हर स्टेट को अपना सत्यापन और साइड इफ़ेक्ट चाहिए, जैसे `Paid.cancel` में रिफ़ंड।

## कब उपयोग करें

- किसी ऑब्जेक्ट का व्यवहार उसके मोड पर निर्भर करता है, और आप कई मेथड में एक स्टेटस फ़ील्ड पर वही शर्त पाते हैं।
- हर स्टेट का सार्थक, अलग व्यवहार है: अलग सत्यापन, अलग साइड इफ़ेक्ट, अलग वैध ऑपरेशन।
- जीवनचक्र में नई स्टेट आने की संभावना है, और आप उन्हें हर मेथड को संपादित किए बिना जोड़ना चाहते हैं।
- आपको हर स्टेट के लिए “यहाँ से क्या हो सकता है?” का एक स्पष्ट, समीक्षा योग्य जवाब चाहिए, उदाहरण के लिए ऑर्डर, पेमेंट, दस्तावेज़ स्वीकृति या कनेक्शन प्रबंधन में।
- प्रोटोकॉल हैंडलर और पार्सर, जहाँ अगले इनपुट का अर्थ इस पर निर्भर करता है कि पहले क्या आया।
- गेम के पात्र और यूज़र इंटरफ़ेस टूल जिनके नियंत्रण कूदते, खींचते या संपादित करते समय अलग व्यवहार करते हैं।

## कब उपयोग न करें

- मामूली अंतर वाली दो या तीन स्टेट हैं। एक स्टेटस फ़ील्ड और एक छोटा `switch` पढ़ने में आसान हैं।
- स्टेट केवल इसमें अलग हैं कि कौन-से संक्रमण वैध हैं। एक संक्रमण टेबल या एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) लाइब्रेरी ग्राफ़ को एक जगह दृश्य रखती है।
- व्यवहार ऑब्जेक्ट नहीं, कॉलर चुनता है और बनाए रखता है। वह [स्ट्रैटेजी](../स्ट्रैटेजी/) है।
- आप इसके बजाय कंपाइल के समय अवैध स्टेट को असंभव बना सकते हैं। [टाइपस्टेट](../टाइपस्टेट/) या [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) के साथ, एक `ShippedOrder` में बस कोई `cancel` मेथड नहीं होता, और गलती कभी कंपाइल नहीं होती।
- जीवनचक्र संग्रहीत है और कई सेवाओं द्वारा संसाधित होता है। इसे स्पष्ट स्टेटस डेटा और इवेंट के रूप में मॉडल करें; इसे हर सर्विस में इन-मेमोरी ऑब्जेक्ट में बिखेरना असहमति को आमंत्रित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक स्टेट के सभी नियम एक क्लास में रहते हैं | एक ऑपरेशन का व्यवहार कई क्लासों में फैला होता है |
| एक स्टेट जोड़ना शायद ही कभी मौजूदा स्टेट को छूता है | क्लासों की संख्या स्टेट की संख्या के साथ बढ़ती है |
| अवैध ऑपरेशन ज़ोर से और सुसंगत रूप से विफल होते हैं | कंक्रीट स्टेट को अक्सर कॉन्टेक्स्ट के आंतरिक हिस्सों तक पहुँच चाहिए, जो कॉन्टेक्स्ट के इंटरफ़ेस को चौड़ा करता है |
| संक्रमण स्पष्ट हैं और लॉग या ऑडिट करना आसान है | जब स्टेट उत्तराधिकारी चुनती हैं, तो समग्र ग्राफ़ किसी एक जगह दिखाई नहीं देता |
| एक स्टेटस फ़ील्ड पर बड़ी शर्तें हटाता है | स्टेट ऑब्जेक्ट को संग्रहीत और बहाल करने के लिए एक स्टेटस वैल्यू से और उस तक एक मैपिंग चाहिए |

केंद्रीय तनाव कोड को स्टेट के अनुसार संगठित करने और ऑपरेशन के अनुसार संगठित करने के बीच है। शर्तें `cancel` के बारे में सब कुछ एक मेथड में समूहित करती हैं; स्टेट पैटर्न `Paid` के बारे में सब कुछ एक क्लास में समूहित करता है। दोनों में से कोई मुफ़्त नहीं है। वह धुरी चुनें जिसके साथ आपके बदलाव आते हैं: अगर व्यवसाय स्टेट जोड़ता रहता है, तो स्टेट के अनुसार संगठित करें; अगर वह ऐसे ऑपरेशन जोड़ता रहता है जिनका जवाब हर स्टेट को देना है, तो शर्त या एक टेबल कम चोट पहुँचा सकती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्टेटलेस स्टेट ऑब्जेक्ट साझा करें।** अगर स्टेट कोई प्रति-ऑर्डर डेटा नहीं रखतीं, तो हर एक का एक इंस्टेंस हर कॉन्टेक्स्ट की सेवा करता है, जो [फ़्लाईवेट](../फ़्लाईवेट/) का विचार है। अगर किसी स्टेट को अपना डेटा चाहिए (एक रीट्राई गिनती, एक टाइमर), तो हर संक्रमण पर एक नया इंस्टेंस बनाएँ।
- **`transitionTo` को संकीर्ण रखें।** TypeScript में friend क्लासें नहीं हैं, इसलिए एक पब्लिक मेथड आम है। इसे आंतरिक के रूप में दस्तावेज़ित करें, या स्टेट को पूरे कॉन्टेक्स्ट के बजाय एक छोटा कॉलबैक पास करें।
- **ऑब्जेक्ट नहीं, स्टेटस संग्रहीत करें।** डेटाबेस में `order.status` संग्रहीत करें और लोड पर एक लुकअप टेबल से उसे वापस एक स्टेट इंस्टेंस में मैप करें। मैपिंग को एक `Record<OrderStatus, OrderState>` से संपूर्ण बनाएँ ताकि कोई नया स्टेटस भुलाया न जा सके।
- **प्रवेश और निकास कार्रवाइयों को एक जगह रखें।** अगर `Paid` में हर आगमन पर एक रसीद भेजनी है, तो हर पूर्ववर्ती में कॉल दोहराने के बजाय `transitionTo` द्वारा कॉल किए जाने वाले `onEnter` और `onExit` हुक जोड़ें।
- **संक्रमण लॉग करें।** एक संक्रमण इतिहास, जैसे ऊपर `history`, सस्ता है और सपोर्ट टिकट में अमूल्य है।
- **स्टेट विस्फोट पर नज़र रखें।** अगर दो स्वतंत्र पहलू बदलते हैं (पेमेंट और फ़ुलफ़िलमेंट), तो हर संयोजन के लिए एक अकेली स्टेट क्लास जल्दी गुणा होती है। दो स्टेट मशीनों में बाँटें या पदानुक्रमित स्टेटचार्ट का उपयोग करें।
- **हर स्टेट के लिए टेस्ट करें।** कॉन्टेक्स्ट को किसी दी गई स्टेट में रखें, हर ऑपरेशन आज़माएँ, और परिणाम या अस्वीकृति पर असर्ट करें। संक्रमण ग्राफ़ पर एक टेबल-संचालित टेस्ट सस्ते में रिग्रेशन पकड़ता है।
- **रीफ़ैक्टरिंग से पहुँचें।** [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) स्टेटस जाँचों से स्टेट क्लासों तक का चरणबद्ध रास्ता है।

## ज्ञात उपयोग

- Design Patterns पुस्तक का प्रेरक उदाहरण एक TCP कनेक्शन है जिसकी `open`, `close` और `acknowledge` रिक्वेस्ट स्थापित, सुनने वाली और बंद स्टेट में अलग व्यवहार करती हैं।
- ड्रॉइंग एडिटर सक्रिय टूल (चुनें, आकृति बनाएँ, टेक्स्ट) को मौजूदा स्टेट के रूप में मॉडल करते हैं जो माउस इवेंट की व्याख्या करती है; पुस्तक इसके लिए HotDraw और Unidraw फ़्रेमवर्क का हवाला देती है।
- गेम इंजन आमतौर पर पात्र और AI व्यवहार को स्टेट ऑब्जेक्ट के रूप में मॉडल करते हैं, जैसा Robert Nystrom की *Game Programming Patterns* में वर्णित है।
- JavaScript के लिए XState और Java के लिए Spring Statemachine जैसी स्टेटचार्ट लाइब्रेरी इस पैटर्न के टेबल-संचालित और पदानुक्रमित रिश्तेदारों को लागू करती हैं।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): वही संरचना, लेकिन क्लाइंट व्यवहार चुनता है और वह शायद ही बदलता है; स्टेट के साथ, ऑब्जेक्ट अपनी स्टेट बदलने के साथ अपना व्यवहार स्वयं बदलता है।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): अंतर्निहित मॉडल; स्टेट इसका एक कार्यान्वयन है, जो तब सबसे अच्छा है जब स्टेट का समृद्ध व्यवहार हो।
- [टाइपस्टेट](../टाइपस्टेट/): स्टेट को टाइप में एनकोड करता है ताकि अवैध ऑपरेशन रन टाइम पर विफल होने के बजाय कंपाइल ही न हों।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): हर स्टेट के डेटा को उसके अपने टाइप के रूप में मॉडल करने के पीछे का डिज़ाइन सिद्धांत।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): वह रीफ़ैक्टरिंग जो स्टेटस शर्तों को स्टेट क्लासों में बदलती है।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): वह स्मेल जो सबसे अधिक बार एक गायब स्टेट का संकेत देता है।
- [फ़्लाईवेट](../फ़्लाईवेट/): स्टेटलेस स्टेट ऑब्जेक्ट कई कॉन्टेक्स्ट में कैसे साझा किए जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। State की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। State पैटर्न के साथ एक गमबॉल मशीन बनाती है।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, “State”। <https://gameprogrammingpatterns.com/state.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Conditional with Polymorphism” देखें। <https://martinfowler.com/books/refactoring.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। फ़ाइनाइट-स्टेट मशीनों के लिए नेस्टेड switch, संक्रमण टेबल और State पैटर्न की तुलना करती है।
- David Harel, “Statecharts: A Visual Formalism for Complex Systems”, *Science of Computer Programming*, 1987। पदानुक्रमित स्टेट मशीनों का मूल।
- Refactoring.Guru, “State”। <https://refactoring.guru/design-patterns/state>
- Wikipedia, “State pattern”। <https://en.wikipedia.org/wiki/State_pattern>
