---
title: फ़ंक्शन इनलाइन करें
slug: फ़ंक्शन-इनलाइन-करें
category: refactorings
kind: refactoring
summary: एक function की calls को function की body से बदलें, फिर function हटाएँ, जब body नाम जितनी स्पष्ट हो या अप्रत्यक्षता अब अपनी जगह नहीं कमाती।
aliases:
  - फ़ंक्शन इनलाइन करें
  - मेथड इनलाइन करें
  - Inline Function
  - Inline Method
tags:
  - refactoring
  - readability
  - functions
  - indirection
related:
  - फ़ंक्शन-निकालें
  - वेरिएबल-इनलाइन-करें
  - आलसी-एलिमेंट
  - मिडिल-मैन
  - मिडिल-मैन-हटाएँ
  - क्लास-इनलाइन-करें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - अनुमानित-सामान्यता
---
# फ़ंक्शन इनलाइन करें

## सारांश

Inline Function एक function की हर call को उस function की body से बदलता है और फिर function हटाता है। आप इसका उपयोग तब करते हैं जब एक function का नाम पाठक को कुछ नहीं बताता जो इसकी body पहले से नहीं कहती, जब functions की एक श्रृंखला केवल अगले को प्रत्यायोजित करती है, या बुरी तरह विभाजित कोड को फिर से निकालने से पहले पुनः समूहित करने के लिए एक अस्थायी कदम के रूप में। यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उलटा है, और Martin Fowler की *Refactoring* के पहले संस्करण में इसे Inline Method कहा गया था।

## प्रेरणा

छोटे, अच्छी तरह नामित functions आमतौर पर पाठक के लिए एक उपहार हैं। हर नाम इरादा समझाता है, और आप body केवल तभी खोलते हैं जब आपको विवरणों की परवाह हो। लेकिन अप्रत्यक्षता की एक कीमत है। हर function सीखने के लिए एक और नाम है, “go to definition” में एक और छलांग, और एक और स्थान जहाँ एक पाठक सोचता है कि क्या कुछ सूक्ष्म चल रहा है। जब एक function की body पहले से उसके नाम जितनी स्पष्ट है, तो function जितना वापस देता है उससे अधिक लागत लेता है, और आपको इसे इसके callers में मोड़ देना चाहिए।

Fowler *Refactoring* के दूसरे संस्करण में inline करने के तीन मुख्य कारण देते हैं:

- **body नाम जितनी स्पष्ट है।** `isPaid(order)` नामक एक function जिसकी body `order.status === "paid"` है अर्थ जोड़े बिना एक छलांग जोड़ता है। अगर अभिव्यक्ति अपने आप अच्छी पढ़ती है, तो इसे अपने आप खड़ा रहने दें।
- **अप्रत्यक्षता ढेर हो गई है।** कोड जो बदलाव के कई दौरों से विकसित हुआ अक्सर उन functions के साथ समाप्त होता है जो functions को call करते हैं जो functions को call करते हैं, हर परत अपने arguments सीधे आगे पास करती है। पाठकों को काम करने वाली एक पंक्ति खोजने के लिए श्रृंखला पर चलना पड़ता है। यह function स्तर पर [आलसी एलिमेंट](../आलसी-एलिमेंट/) smell है, और class स्तर पर यह [मिडिल मैन](../मिडिल-मैन/) बन जाता है।
- **आप पुनः समूहित करना चाहते हैं।** कभी-कभी functions का एक set ग़लत रेखाओं के साथ विभाजित होता है। सबसे तेज़ सुधार उन सभी को एक बड़े function में inline करना, पूरे को देखना, और फिर बेहतर सीमाओं के साथ फिर से [निकालना](../फ़ंक्शन-निकालें/) है। Kent Beck *Tidy First?* में इस चाल के पहले आधे को “One Pile” कहते हैं: जब टुकड़े भ्रमित करने वाले हों, तो उन्हें फिर से विभाजित करने से पहले वापस एक साथ रखें।

inline करना अन्य refactorings के बाद एक सामान्य सफ़ाई भी है। अगर आपने एक migration wrapper के साथ [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग किया, तो पुराना function एक पतला forwarder बन जाता है, और callers के आगे बढ़ने के बाद Inline Function वह है जिससे आप इसे हटाते हैं। अगर एक abstraction एक ऐसे भविष्य के लिए जोड़ा गया जो कभी नहीं आया, तो इसे inline करना [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) का एक प्रत्यक्ष उत्तर है।

ध्यान दें कि यह मानव पाठकों के लिए एक source-स्तरीय refactoring है। इसका प्रदर्शन से बहुत कम लेना-देना है। compilers और JavaScript engines पहले से hot call sites पर [inline expansion](https://en.wikipedia.org/wiki/Inline_expansion) करते हैं, इसलिए आप हाथ से inline करके शायद ही कभी गति प्राप्त करते हैं। स्पष्टता के लिए inline करें, और गति के लिए inline करने से पहले मापें।

## प्रक्रिया

छोटे चरणों में काम करें और हर एक के बाद परीक्षण चलाएँ। कुछ editors, जैसे JetBrains WebStorm, functions के लिए एक स्वचालित “Inline” कार्रवाई प्रदान करते हैं जो सरल मामलों को संभालती है, लेकिन आपको फिर भी समझना चाहिए कि यह क्या करती है ताकि आप परिणाम की समीक्षा कर सकें।

1. **जाँचें कि function polymorphic नहीं है।** अगर यह एक method है जिसे एक subclass override करता है, या एक interface का implementation जिस तक callers interface के ज़रिए पहुँचते हैं, तो आप इसे inline नहीं कर सकते: call site नहीं जानती कि कौन सी body चलेगी। केवल ठीक एक implementation वाले functions को inline करें।
2. **सभी callers खोजें।** text search के बजाय अपने editor के “find all references” का उपयोग करें, क्योंकि एक text search aliases के ज़रिए calls को छोड़ देती है और नाम साझा करने वाले असंबंधित functions को पाती है। अगर function एक प्रकाशित package से export किया गया है, तो आप हर caller को नियंत्रित नहीं करते; नीचे “कब उपयोग न करें” सूची देखें।
3. **हर call को body से बदलें।** चलते-चलते parameters के लिए arguments प्रतिस्थापित करें। अगर एक parameter एक से अधिक बार उपयोग होता है और argument side effects या वास्तविक लागत वाली एक अभिव्यक्ति है, तो इसे पहले एक स्थानीय variable को assign करें ताकि इसका ठीक एक बार मूल्यांकन हो।
4. **हर प्रतिस्थापन के बाद परीक्षण करें।** आपको हर call को एक बैठक में inline करने की ज़रूरत नहीं है। एक बार में एक call inline करना और उनके बीच commit करना हर कदम को तुच्छ रूप से समीक्षा योग्य रखता है।
5. **function परिभाषा हटाएँ** जब कोई callers न बचे। परीक्षण फिर से चलाएँ।

कई चीज़ें प्रतिस्थापन को कठिन बनाती हैं, और हर एक ध्यान के एक क्षण की हक़दार है:

- **शुरुआती returns।** function body के बीच में एक `return` inline होने पर caller से return करेगा। पहले body को एक अकेली अभिव्यक्ति या एक सशर्त assignment में पुनर्गठित करें, या तय करें कि function एक अच्छा उम्मीदवार नहीं है।
- **recursion।** एक recursive function को अपने आप में inline नहीं किया जा सकता; इसे एक function के रूप में छोड़ें।
- **`this` और closures।** एक method body `this` को संदर्भित करती है, और एक nested function स्थानीय variables को पकड़ सकता है। जब आप body को किसी अन्य class या module में एक caller में ले जाते हैं, तो उन संदर्भों को फिर से लिखने की ज़रूरत होती है, और private members वहाँ से बिल्कुल पहुँच योग्य नहीं हो सकते।
- **मूल्यांकन क्रम।** एक function call body चलाने से पहले अपने सभी arguments का मूल्यांकन करती है। inline करने के बाद, एक argument अभिव्यक्ति बाद में चल सकती है, या बिल्कुल नहीं अगर यह `&&` के दाईं ओर समाप्त होती है। यह केवल तभी मायने रखता है जब arguments के side effects हों, जो जाँचने का एक अच्छा कारण है।

अगर body इतनी जटिल है कि ये मुद्दे ढेर हो जाते हैं, तो Fowler की सलाह रुकना है: एक function जिसे inline करना कठिन है शायद एक function है जो मौजूद रहने का हक़दार है।

## उदाहरण

यहाँ एक warehouse सिस्टम में एक fulfillment सर्विस का भाग है। यह कई pull requests के ज़रिए बढ़ा है, हर एक एक छोटा helper जोड़ता, और अब `release` पढ़ने का मतलब तर्क की दो पंक्तियाँ खोजने के लिए पाँच functions खोलना है।

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  status: OrderStatus;
  onHold: boolean;
  warehouseId: string;
  lines: OrderLine[];
}

interface InventoryClient {
  reserve(warehouseId: string, sku: string, quantity: number): Promise<void>;
}

export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.canRelease(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private canRelease(order: Order): boolean {
    return this.isReleasable(order);
  }

  private isReleasable(order: Order): boolean {
    return this.isPaid(order) && this.isNotOnHold(order);
  }

  private isPaid(order: Order): boolean {
    return order.status === "paid";
  }

  private isNotOnHold(order: Order): boolean {
    return !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    await this.doReserve(order.warehouseId, order.lines);
  }

  private async doReserve(warehouseId: string, lines: OrderLine[]): Promise<void> {
    for (const line of lines) {
      await this.inventory.reserve(warehouseId, line.sku, line.quantity);
    }
  }
}
```

इनमें से कुछ functions अपने नाम कमाते हैं और कुछ नहीं। `canRelease` `isReleasable` के लिए एक शुद्ध pass-through है। `isPaid` और `isNotOnHold` उन अभिव्यक्तियों को लपेटते हैं जो पहले से अंग्रेज़ी की तरह पढ़ती हैं। `doReserve` एक क्लासिक “do” helper है जिसे `reserveStock` बिना कुछ जोड़े आगे भेजता है।

**चरण 1: pass-through को inline करें।** `canRelease` का एक caller है और override नहीं होता (यह private है, और class subclassing के लिए डिज़ाइन नहीं की गई)। call को इसकी body से बदलें, परीक्षण चलाएँ, और इसे हटाएँ।

```typescript
async release(order: Order): Promise<boolean> {
  if (!this.isReleasable(order)) return false;
  await this.reserveStock(order);
  return true;
}
```

**चरण 2: तुच्छ predicates को inline करें।** `isReleasable` के अंदर हर call को उस अभिव्यक्ति से बदलें जिसे यह लपेटती है। किसी भी argument के side effects नहीं हैं, इसलिए मूल्यांकन क्रम मायने नहीं रखता।

```typescript
private isReleasable(order: Order): boolean {
  return order.status === "paid" && !order.onHold;
}
```

ध्यान दें कि हमने `isReleasable` रखा। यह दो नियमों को एक business अवधारणा में मिलाता है, “यह order warehouse छोड़ सकता है”, और वह अवधारणा बढ़ने की संभावना है (धोखाधड़ी जाँचें, पता सत्यापन)। नाम कुछ ऐसा कहता है जो body नहीं कहती।

**चरण 3: forwarder को inline करें।** `doReserve` order के टुकड़ों को अलग parameters के रूप में लेता है। जब आप इसे inline करते हैं, तो parameters के लिए `order.warehouseId` और `order.lines` प्रतिस्थापित करें।

```typescript
export class FulfillmentService {
  constructor(private readonly inventory: InventoryClient) {}

  async release(order: Order): Promise<boolean> {
    if (!this.isReleasable(order)) return false;
    await this.reserveStock(order);
    return true;
  }

  private isReleasable(order: Order): boolean {
    return order.status === "paid" && !order.onHold;
  }

  private async reserveStock(order: Order): Promise<void> {
    for (const line of order.lines) {
      await this.inventory.reserve(order.warehouseId, line.sku, line.quantity);
    }
  }
}
```

callers को कोई अंतर नहीं दिखता, जो बाहर से एक refactoring को कैसा महसूस होना चाहिए:

```typescript
const inventory: InventoryClient = {
  async reserve(warehouseId, sku, quantity) {
    console.log(`reserve ${quantity} x ${sku} in ${warehouseId}`);
  },
};

const service = new FulfillmentService(inventory);
const released = await service.release({
  id: "ORD-2201",
  status: "paid",
  onHold: false,
  warehouseId: "WH-EAST",
  lines: [
    { sku: "BOLT-M8", quantity: 200 },
    { sku: "NUT-M8", quantity: 200 },
  ],
});
console.log(released); // true
```

class सात members से चार पर गई, और हर शेष function का एक नाम है जो जानकारी जोड़ता है। एक पाठक अब screen छोड़े बिना पूरा release नियम देख सकता है।

**पुनः समूहन पर एक नोट।** मान लीजिए इसके बजाय कि `reserveStock` और एक भाई `releaseStock` हर एक मनमानी रेखाओं (“validate”, “build request”, “send”) के साथ तीन helpers में विभाजित किए गए थे। सभी छह को उनके दो माता-पिता में inline करना अक्सर प्रकट करता है कि वास्तविक सीवन अलग है: शायद दोनों एक “warehouse द्वारा समूहित पंक्तियाँ” चरण साझा करते हैं जो एक function होने का हक़दार है। पहले inline करें, पूरे को देखें, फिर फिर से निकालें। एक बड़े function के ज़रिए चक्कर आमतौर पर छोटे टुकड़ों को जगह पर पुनर्व्यवस्थित करने की कोशिश से तेज़ है।

## कब उपयोग करें

- **जब बॉडी इसे उतनी ही स्पष्टता से कहती है जितना नाम।** स्वाभाविक रूप से पढ़ने वाली एक अभिव्यक्ति (`order.lines.length === 0`, `!user.disabled`) को लपेटने वाला एक एक-पंक्ति फ़ंक्शन आमतौर पर जा सकता है, जब तक कि नाम एक डोमेन अवधारणा को न पकड़े जो अभिव्यक्ति नहीं पकड़ती।
- **जब फ़ंक्शन केवल अन्य फ़ंक्शनों को आगे भेजते हैं।** एक श्रृंखला जहाँ हर परत अगले को वही आर्गुमेंट पास करती है अर्थ जोड़े बिना छलांगें जोड़ती है। इसे ढहाएँ ताकि पाठक एक कदम में तर्क तक पहुँचें।
- **जब फ़ंक्शनों का एक समूह ग़लत सीमाओं के साथ विभाजित है।** उन्हें वापस एक स्थान में इनलाइन करें, फिर उन सीवनों के साथ निकालें जो पूरा प्रकट करता है।
- **जब एक माइग्रेशन रैपर हटा रहे हों।** एक [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) माइग्रेशन के बाद, पुराना नाम एक फ़ॉरवर्डर है। इसे किसी भी शेष कॉलर में इनलाइन करें और इसे हटाएँ।
- **जब एक ऐसे भविष्य के लिए बने अमूर्तन को साफ़ कर रहे हों जो नहीं आया।** एक कार्यान्वयन और दूसरे की कोई संभावना के बिना एक स्ट्रैटेजी हुक एक उम्मीदवार है। [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) देखें।
- **जब एक फ़ंक्शन बुरी तरह नामित है और आप एक अच्छा नाम नहीं खोज सकते।** कभी-कभी ईमानदार चाल इसे इनलाइन करना, संदर्भ में कोड को देखना, और तय करना है कि क्या एक बेहतर निकासी मौजूद है।

## कब उपयोग न करें

- **जब function polymorphic है।** अगर subclasses method को override करते हैं, या callers इस तक कई implementations वाले एक interface के ज़रिए पहुँचते हैं, तो एक call site पर एक body को inline करना दूसरों के लिए व्यवहार बदलता है।
- **जब function एक प्रकाशित interface का भाग है।** आप उन callers में inline नहीं कर सकते जिन्हें आप नियंत्रित नहीं करते। इसके बजाय इसे एक स्पष्ट प्रतिस्थापन के साथ deprecate करें, और केवल अपने codebase के अंदर inline करें। [API डेप्रिकेशन](../api-डेप्रिकेशन/) देखें।
- **जब नाम एक domain अवधारणा को पकड़ता है।** `isEligibleForFreeShipping(order)` में आज केवल एक तुलना हो सकती है, लेकिन नाम ही business नियम है। इसे inline करना नियम को call sites में बिखेरता है, और नियम में अगला बदलाव [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) बन जाता है।
- **जब कई callers हैं और body तुच्छ से अधिक है।** एक पाँच-पंक्ति body को बीस स्थानों में inline करना [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) बनाता है। केवल तभी inline करें जब body इतनी छोटी हो कि दोहराव हानिरहित हो।
- **जब body में शुरुआती returns, recursion, या private स्थिति का भारी उपयोग है।** ये प्रतिस्थापन को त्रुटि-प्रवण बनाते हैं। अगर inline करने के लिए पहले body को पुनर्गठित करना पड़ता है, तो पूछें कि क्या function एक वास्तविक काम कर रहा है।
- **जब उद्देश्य गति है।** engines पहले से hot calls को inline करते हैं। प्रदर्शन के लिए हाथ से केवल तभी inline करें जब एक profiler दिखाए कि call स्वयं लागत है, जो दुर्लभ है।

## उलटी रीफ़ैक्टरिंग

[फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) ठीक उलटा है: यह एक टुकड़ा लेता है, इसे एक नाम देता है, और इसे एक call से बदलता है। दोनों अक्सर एक साथ उपयोग होते हैं। पूरे को देखने के लिए functions के एक भ्रमित करने वाले समूह को inline करें, फिर बेहतर रेखाओं के साथ फिर से निकालें। अगर आप ख़ुद को एक function inline करते पाते हैं जिसे आपने पिछले सप्ताह निकाला, तो यह एक विफलता नहीं है; यह सीखने की सामान्य लय है कि कोड के एक टुकड़े में वास्तविक सीवन कहाँ हैं।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): उलटा, और पुनः समूहित करने के लिए inline करने के बाद स्वाभाविक अगला कदम।
- [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/): एक स्थानीय variable के लिए वही विचार जिसका नाम उसकी अभिव्यक्ति में कुछ नहीं जोड़ता।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक function या class की code smell जो अपने अस्तित्व को उचित ठहराने के लिए बहुत कम करता है।
- [मिडिल मैन](../मिडिल-मैन/): अत्यधिक forwarding का class-स्तरीय संस्करण, जिसका इलाज [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) द्वारा होता है।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): बहुत कम करने वाली एक class को दूसरी में मोड़ता है, जैसे Inline Function functions के लिए करता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): इसकी migration प्रक्रिया forwarders छोड़ती है जिन्हें Inline Function हटाता है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): काल्पनिक ज़रूरतों के लिए जोड़ी गई अप्रत्यक्षता inline करने का एक बार-बार लक्ष्य है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Extract Function के साथ Inline Function को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Inline Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल “Inline Method” प्रविष्टि।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। “One Pile” tidying: पुनर्गठित करने से पहले बिखरे टुकड़ों को एक साथ इकट्ठा करें।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। कई pattern-निर्देशित refactorings में एक कदम के रूप में inline करने का उपयोग करता है, “Inline Singleton” सहित।
- Martin Fowler, “FunctionLength”, martinfowler.com, 2016। छोटे, इरादा-प्रकट करने वाले functions का तर्क, जो आपको यह भी बताता है कि कब एक function अपनी जगह नहीं कमा रहा। <https://martinfowler.com/bliki/FunctionLength.html>
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”। editor की code actions का वर्णन करता है, TypeScript language सर्विस द्वारा प्रदान की गई refactorings सहित। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Inline expansion”। compiler optimization, जो इस refactoring से संबंधित है लेकिन अलग है। <https://en.wikipedia.org/wiki/Inline_expansion>
- Wikipedia, “Code refactoring”। <https://en.wikipedia.org/wiki/Code_refactoring>
