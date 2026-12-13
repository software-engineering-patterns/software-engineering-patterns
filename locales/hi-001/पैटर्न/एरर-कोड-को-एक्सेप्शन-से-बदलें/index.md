---
title: एरर कोड को एक्सेप्शन से बदलें
slug: एरर-कोड-को-एक्सेप्शन-से-बदलें
category: refactorings
kind: refactoring
summary: "-1, null, या एक status code जैसे विशेष return मानों के साथ विफलता का संकेत देना बंद करें, और एक exception throw करें जिसे caller चुपचाप अनदेखा नहीं कर सकता।"
aliases:
  - एरर कोड को एक्सेप्शन से बदलें
  - रिटर्न कोड को एक्सेप्शन से बदलें
  - Replace Error Code with Exception
  - Replace Return Code with Exception
tags:
  - refactoring
  - error-handling
  - exceptions
  - api-design
related:
  - रिज़ल्ट-टाइप
  - कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन
  - एरर-छिपाना
  - फ़ेल-फ़ास्ट
  - स्पेशल-केस-लाएँ
  - क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
  - असर्शन-लाएँ
---
# एरर कोड को एक्सेप्शन से बदलें

## सारांश

Replace Error Code with Exception एक function को जो अपने return मान (एक `-1`, एक `false`, एक `null`, या एक संख्यात्मक status) के ज़रिए विफलता की रिपोर्ट करता है बदलता है ताकि यह इसके बजाय एक [exception](https://en.wikipedia.org/wiki/Exception_handling) throw करे। सामान्य return मान का तब केवल सफलता अर्थ होता है, और विफलता एक अलग चैनल पर यात्रा करती है जिसे callers ग़लती से अनदेखा नहीं कर सकते। Martin Fowler ने इस चाल को *Refactoring* (1999) के पहले संस्करण में सूचीबद्ध किया, और यह online refactoring catalog में बनी हुई है। यह इस बारे में विकल्पों के एक परिवार का है कि कोड विफलता की रिपोर्ट कैसे करता है, और यह केवल तब सही है जब विफलता caller के लिए असामान्य है; यह page यह भी कवर करता है कि दूसरी तरफ़ कब जाना है।

## प्रेरणा

[return codes](https://en.wikipedia.org/wiki/Return_code) exceptions के बिना भाषाओं से आते हैं। C में, एक function `-1` return करता है और `errno` set करता है, और हर caller से जाँच की अपेक्षा की जाती है। परेशानी “अपेक्षा” शब्द है। कुछ भी जाँच को लागू नहीं करता, और व्यवहार में कई callers इसे छोड़ देते हैं, विशेष रूप से जल्दी में लिखे गए, तीन परत ऊपर वाले, और उन code paths में जिनका कोई परीक्षण नहीं करता।

error codes कई अलग समस्याएँ पैदा करते हैं:

- **उन्हें अनदेखा करना आसान है।** एक caller जो `-1` से तुलना करना भूल जाता है एक नकली मान के साथ आगे बढ़ता है। विफलता बाद में, कहीं और, एक भ्रामक लक्षण के साथ सामने आती है। यह [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) का उलटा है, और यह अक्सर [एरर छिपाना](../एरर-छिपाना/) में बदल जाता है।
- **वे return मान पर अधिक भार डालते हैं।** जब `-1` का अर्थ “नहीं मिला” है और किसी अन्य संख्या का अर्थ “index” है, तो return type दो अर्थों को मिलाता है। यह [semipredicate समस्या](https://en.wikipedia.org/wiki/Semipredicate_problem) है: क्या होता है जब एक वैध परिणाम संयोग से error मान के बराबर होता है?
- **उन्हें हाथ से ऊपर पास करना होगा।** अगर वह कोड जो विफलता को संभाल सकता है उस कोड से तीन calls दूर है जो इसे पहचानता है, तो बीच के हर function को एक `if (result < 0) return result;` पंक्ति की ज़रूरत है। वह plumbing वास्तविक तर्क को भीड़ से भर देती है।
- **वे कम जानकारी ले जाते हैं।** एक `-2` आपको बताता है कि कुछ विफल हुआ लेकिन कौन सा order, कौन सा product, या कितनी इकाइयाँ ग़ायब थीं नहीं।

एक exception इन्हें ठीक करता है। इसे ग़लती से अनदेखा नहीं किया जा सकता: अगर कोई इसे catch नहीं करता, तो operation रुक जाता है और विफलता की रिपोर्ट होती है। यह मध्यवर्ती परतों को स्वचालित रूप से छोड़ देता है। यह एक type ले जाता है जिस पर handler शाखा कर सकता है, एक संदेश, संरचित fields, और एक stack trace। और function का return type अब केवल सफलता मामले का वर्णन करता है।

Fowler की अपनी चेतावनी इस refactoring का अच्छी तरह उपयोग करने का केंद्र है: exceptions का उपयोग असाधारण व्यवहार के लिए होना चाहिए, उन विफलताओं के लिए जिनकी तत्काल caller सामान्य प्रवाह के भाग के रूप में अपेक्षा नहीं करता। अगर एक विफलता नियमित है, रोज़मर्रा के business का भाग (एक खोज जो कुछ नहीं पाती, एक validation जो उपयोगकर्ता input को अस्वीकार करता है, एक coupon code जो मौजूद नहीं है), तो एक exception ग़लत उपकरण है। सामान्य परिणामों के लिए exceptions का उपयोग [कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/) anti-pattern है, और उस मामले में *Refactoring* का दूसरा संस्करण आपको Replace Exception with Precheck की ओर इंगित करता है, caller को पहले स्थिति जाँचने देते हुए। TypeScript में, एक स्पष्ट [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) अपेक्षित विफलताओं के लिए एक और मज़बूत विकल्प है। इनके बीच चुनना वास्तविक निर्णय है; प्रक्रिया आसान है।

## प्रक्रिया

1. **तय करें कि क्या विफलता असाधारण है।** पूछें कि क्या एक विशिष्ट caller सामान्य काम के भाग के रूप में इस परिणाम की अपेक्षा करता है। अगर हाँ, तो रुकें और इसके बजाय एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) या एक precheck पर विचार करें। अगर नहीं, तो जारी रखें।
2. **exception type परिभाषित करें।** विफलता के नाम पर `Error` की एक subclass बनाएँ (`InsufficientStockError`, `InventoryError2` नहीं), उस data के लिए fields के साथ जिसकी एक handler या एक log को ज़रूरत है। तय करें कि क्या मौजूदा error types पहले से इसे कवर करते हैं।
3. **हर caller को खोजें और तय करें कि हर एक को विफलता को कैसे संभालना चाहिए।** वे callers जो code जाँचते हैं और ठीक होते हैं call के चारों ओर एक `try/catch` पाते हैं। वे callers जो केवल code को प्रचारित करते हैं आमतौर पर बस जाँचना बंद कर सकते हैं। वे callers जिन्होंने code को अनदेखा किया कुछ नहीं पाते, जो अक्सर एक bug fix है जिसका आपको commit में उल्लेख करना चाहिए।
4. **अगर कई callers हैं, तो चरणों में migrate करें।** Fowler का दृष्टिकोण एक नया function बनाना है जो throw करता है, पुराने के संदर्भ में या इसके विपरीत लागू किया गया, callers को एक-एक करके ले जाना, और पुराने function को हटाना जब इसके कोई callers न बचें। हर caller के बाद परीक्षण चलाएँ।
5. **function को throw करने के लिए बदलें** उस स्थान पर जहाँ यह code return करता था, और इसके return type को बदलें ताकि इसमें अब error मान शामिल न हो।
6. **error-code जाँचों को हटाएँ** और मध्यवर्ती परतों में प्रचार boilerplate को।
7. **compile और परीक्षण करें,** उन परीक्षणों सहित जो assert करते हैं कि exception सही type और data के साथ throw होता है।

## उदाहरण

एक warehouse सर्विस एक order पंक्ति के लिए stock आरक्षित करती है। मूल लेखक ने error codes का उपयोग किया, और callers लागत दिखाते हैं।

```typescript
const ERR_UNKNOWN_SKU = -1;
const ERR_INSUFFICIENT_STOCK = -2;
const ERR_WAREHOUSE_LOCKED = -3;

class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  /** Returns the remaining quantity, or a negative error code. */
  reserve(sku: string, quantity: number): number {
    if (this.locked) return ERR_WAREHOUSE_LOCKED;
    const available = this.onHand.get(sku);
    if (available === undefined) return ERR_UNKNOWN_SKU;
    if (available < quantity) return ERR_INSUFFICIENT_STOCK;
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

function reserveOrder(inventory: Inventory, lines: OrderLine[]): number {
  for (const line of lines) {
    const result = inventory.reserve(line.sku, line.quantity);
    if (result < 0) return result; // propagate
  }
  return 0;
}

function placeOrder(inventory: Inventory, lines: OrderLine[]): string {
  const result = reserveOrder(inventory, lines);
  if (result === ERR_INSUFFICIENT_STOCK) return "Some items are out of stock.";
  if (result === ERR_WAREHOUSE_LOCKED) return "Ordering is paused, try again shortly.";
  return "Order placed.";
}
```

यहाँ तीन bugs और smells छिपे हैं। `placeOrder` `ERR_UNKNOWN_SKU` भूल गया, इसलिए एक अस्तित्वहीन product वाला order “Order placed.” की रिपोर्ट करता है। `reserveOrder` आंशिक रूप से codes अग्रेषित करने के लिए मौजूद है। और जब stock समाप्त हो जाता है, कोई नहीं बता सकता कि किस SKU (stock keeping unit) ने इसका कारण बना या कितनी इकाइयाँ उपलब्ध थीं, इसलिए ग्राहक को एक अस्पष्ट संदेश मिलता है। एक चौथी, सूक्ष्म समस्या भी है जिसे यह refactoring अपने आप हल नहीं करती: जब एक बाद की पंक्ति विफल होती है तो पहले की पंक्तियाँ आरक्षित रहती हैं। exceptions इसे एक स्थान पर संभालना आसान बनाते हैं, जैसा आप देखेंगे।

क्या एक stock कमी असाधारण है? इस business में, storefront checkout button दिखाने से पहले उपलब्धता जाँचता है, इसलिए जब तक `reserve` चलता है एक कमी का मतलब किसी अन्य ख़रीदार के साथ एक दौड़ या एक data समस्या है। यह दुर्लभ है और तत्काल caller इसके बारे में बहुत कुछ नहीं कर सकता। एक अज्ञात SKU एक programming या data त्रुटि है। एक locked warehouse एक परिचालन स्थिति है। तीनों योग्य हैं।

**चरण 1: exception types परिभाषित करें,** उस data को ले जाते हुए जिसकी एक handler को ज़रूरत है।

```typescript
export class ReservationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class UnknownSkuError extends ReservationError {
  constructor(readonly sku: string) {
    super(`Unknown SKU ${sku}`);
  }
}

export class InsufficientStockError extends ReservationError {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
  }
}

export class WarehouseLockedError extends ReservationError {
  constructor() {
    super("Warehouse is locked for stocktake");
  }
}
```

एक सामान्य base class एक caller को एक `instanceof` जाँच के साथ पूरे परिवार को catch करने देती है, जबकि विशिष्ट handlers अभी भी मामलों में भेद कर सकते हैं। `new.target` से `name` set करना हर subclass के लिए पठनीय log output देता है।

**चरण 2: codes return करने के बजाय throw करें।** return type का अब एक अर्थ है: शेष मात्रा।

```typescript
class Inventory {
  private readonly onHand = new Map<string, number>();
  private locked = false;

  constructor(initial: Record<string, number>) {
    for (const [sku, qty] of Object.entries(initial)) this.onHand.set(sku, qty);
  }

  lockForStocktake(): void {
    this.locked = true;
  }

  reserve(sku: string, quantity: number): number {
    if (this.locked) throw new WarehouseLockedError();
    const available = this.onHand.get(sku);
    if (available === undefined) throw new UnknownSkuError(sku);
    if (available < quantity) throw new InsufficientStockError(sku, quantity, available);
    this.onHand.set(sku, available - quantity);
    return available - quantity;
  }

  release(sku: string, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }
}
```

**चरण 3: forwarding हटाएँ और विफलताओं को वहाँ संभालें जहाँ आप उन पर कार्य कर सकते हैं।** मध्यवर्ती function अब कुछ भी अग्रेषित नहीं करता। यह वह rollback प्राप्त करता है जिसकी इसे हमेशा ज़रूरत थी, क्योंकि एक `catch` इसे आंशिक काम को पूर्ववत करने के लिए एक स्थान देता है।

```typescript
function reserveOrder(inventory: Inventory, lines: readonly OrderLine[]): void {
  const reserved: OrderLine[] = [];
  try {
    for (const line of lines) {
      inventory.reserve(line.sku, line.quantity);
      reserved.push(line);
    }
  } catch (error) {
    for (const line of reserved) inventory.release(line.sku, line.quantity);
    throw error;
  }
}

function placeOrder(inventory: Inventory, lines: readonly OrderLine[]): string {
  try {
    reserveOrder(inventory, lines);
    return "Order placed.";
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return `Sorry, only ${error.available} of ${error.sku} left.`;
    }
    if (error instanceof WarehouseLockedError) {
      return "Ordering is paused, try again shortly.";
    }
    throw error; // unknown SKU and anything unexpected go to the global handler
  }
}
```

और उपयोग:

```typescript
const inventory = new Inventory({ "MUG-01": 5, "TEA-07": 1 });

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }, { sku: "TEA-07", quantity: 3 }]));
// "Sorry, only 1 of TEA-07 left."  (the two mugs were released)

console.log(placeOrder(inventory, [{ sku: "MUG-01", quantity: 2 }]));
// "Order placed."

placeOrder(inventory, [{ sku: "MUG-99", quantity: 1 }]);
// throws UnknownSkuError: Unknown SKU MUG-99, instead of silently succeeding
```

`catch (error)` पर ध्यान दें। TypeScript के `strict` flag के अंतर्गत, `useUnknownInCatchVariables` `error` को type `unknown` देता है, इसलिए आपको fields पढ़ने से पहले इसे `instanceof` के साथ संकीर्ण करना होगा। यह एक feature है: JavaScript कुछ भी throw कर सकता है, और compiler आपको जाँचने के लिए मजबूर करता है। अंतिम `throw error` पर भी ध्यान दें। हर exception को catch करना और एक मैत्रीपूर्ण string return करना ठीक वही मौन विफलता फिर से प्रस्तुत करेगा जिसे आपने अभी हटाया।

एक निम्न-स्तरीय error को एक domain वाले में लपेटते समय, इसे cause के रूप में पास करें (`new ReservationError("…", { cause: error })`)। मानक `Error` `cause` विकल्प, ES2022 से उपलब्ध, debugging के लिए मूल stack रखता है।

## कब उपयोग करें

- **जब कॉलर्स नियमित रूप से कोड जाँचना भूल जाते हैं।** अगर आपको एक भी कॉलर मिलता है जो एक विफलता को अनदेखा करता है, तो एपीआई का दुरुपयोग करना बहुत आसान है।
- **जब विफलता दुर्लभ है और तत्काल कॉलर इसे ठीक नहीं कर सकता।** एक ग़ायब कॉन्फ़िगरेशन फ़ाइल, एक दूषित रिकॉर्ड, एक खोया कनेक्शन, एक उल्लंघित इनवेरिएंट: इन्हें ऑपरेशन रोकना चाहिए और एक हैंडलर तक पहुँचना चाहिए जो लॉग, पुनः प्रयास, या रिपोर्ट कर सके।
- **जब कई परतें कोड अग्रेषित करने के अलावा कुछ नहीं करतीं।** एक्सेप्शन उन परतों को छोड़ देते हैं और बॉयलरप्लेट को हटाते हैं।
- **जब एरर मान वैध परिणामों से टकराता है।** अगर ऋण एक, शून्य, या नल भी एक वैध उत्तर हो सकता है, तो रिटर्न टाइप अस्पष्ट है।
- **जब हैंडलर को विवरण की ज़रूरत है।** एक एक्सेप्शन ऑब्जेक्ट टाइप्ड फ़ील्ड और एक स्टैक ट्रेस ले जाता है; एक पूर्णांक नहीं।

## कब उपयोग न करें

- **जब विफलता एक सामान्य, अपेक्षित परिणाम है।** “उस email के साथ कोई उपयोगकर्ता नहीं”, “coupon समाप्त”, और “form field अमान्य” business परिणाम हैं, exceptions नहीं। उन्हें एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/), `{ ok: true; value } | { ok: false; reason }` जैसे एक union, या एक `undefined` के साथ स्पष्ट रूप से return करें जिसे type system track करता है। उनके लिए throw करना [कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/) है।
- **जब caller सस्ते में पहले जाँच सकता है।** अगर `inventory.has(sku)` प्रश्न का उत्तर देता है, तो callers को call करने से पहले परीक्षण करने देना (Fowler का Replace Exception with Precheck) throw और catch करने से सरल है।
- **जब हर caller को विफलता संभालनी होगी और compiler को इसे लागू करना चाहिए।** TypeScript में checked exceptions नहीं हैं: एक function का signature यह घोषित नहीं करता कि यह क्या throw करता है। अगर एक विफलता को संभालना भूलना एक गंभीर bug होगा, तो एक Result type इसे signature का भाग बनाता है, जो एक exception नहीं कर सकता।
- **एक hot path पर जहाँ विफलताएँ बार-बार होती हैं।** एक `Error` बनाना एक stack trace कैप्चर करता है, जिसकी लागत एक मान return करने से कहीं अधिक है। एक parser के लिए जो अपने अधिकांश inputs को अस्वीकार करता है, codes या results बेहतर हैं।
- **process या भाषा सीमाओं के पार।** एक HTTP API, एक message queue, या एक command-line tool अपने caller को throw नहीं कर सकता। status codes और exit codes वहाँ सही अनुबंध हैं; सीमा पर exceptions को codes में अनुवाद करें, और दूसरी तरफ़ वापस।
- **जब एक समझदार डिफ़ॉल्ट मौजूद है।** अगर “कोई छूट नहीं” या “guest ग्राहक” एक पूरी तरह अच्छा उत्तर है, तो विफल होने के बजाय एक special-case मान return करें। [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) देखें।

## उलटी रीफ़ैक्टरिंग

*Refactoring* के पहले संस्करण में इस नाम के साथ कोई उलटा नहीं है, लेकिन दूसरी दिशा में जाना आज TypeScript codebases में सामान्य है। जब आप पाते हैं कि एक throw किया गया exception वास्तव में एक नियमित परिणाम है जिसे callers हमेशा catch करते हैं, तो exception को एक returned [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) से बदलें, या एक precheck से जिसे caller पहले चलाता है। परीक्षण दोनों दिशाओं में एक ही है: यह विफलता function को call करने वाले कोड के लिए कितनी आश्चर्यजनक है?

## संबंधित पैटर्न

- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): मुख्य विकल्प, विफलता को एक स्पष्ट, typed return मान बनाना; अपेक्षित विफलताओं के लिए बेहतर।
- [कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/): वह anti-pattern जो आप बनाते हैं अगर आप इस refactoring को सामान्य परिणामों पर लागू करते हैं।
- [एरर छिपाना](../एरर-छिपाना/): अनदेखे error codes, और अति-व्यापक `catch` blocks, जिसमें बदल जाते हैं।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): वह सिद्धांत जिसका exceptions समर्थन करते हैं, एक अमान्य state के पहले संकेत पर रुकना।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): जब “विफलता” का एक समझदार डिफ़ॉल्ट है, तो एक error का संकेत देने के बजाय उसका प्रतिनिधित्व करने वाला एक object return करें।
- [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/): एक `reserve` जो state बदलता भी है और एक code की रिपोर्ट भी करता है दो काम कर रहा है; उन्हें अलग करना अक्सर स्पष्ट करता है कि कौन सी विफलताएँ असाधारण हैं।
- [असर्शन लाएँ](../असर्शन-लाएँ/): उन स्थितियों के लिए जो सही कोड में कभी नहीं होनी चाहिए, एक assertion एक domain exception की तुलना में धारणा को अधिक प्रत्यक्ष रूप से प्रलेखित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Error Code with Exception, Replace Exception with Test के साथ।
- Martin Fowler, “Replace Error Code with Exception”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceErrorCodeWithException.html>
- Martin Fowler, “Replace Exception with Precheck”, Refactoring catalog, refactoring.com। वह चाल जिसका उपयोग तब करें जब एक विफलता असाधारण न हो। <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler, “Replacing Throwing Exceptions with Notification in Validations”, martinfowler.com, 2014। validation विफलताएँ exceptions क्यों नहीं होनी चाहिए। <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Exceptions”, केवल असाधारण स्थितियों के लिए exceptions का उपयोग करने की सलाह सहित।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 7, “Error Handling”, Michael Feathers द्वारा, return codes की तुलना में exceptions के पक्ष में तर्क देता है।
- Steve Klabnik और Carol Nichols, *The Rust Programming Language*, अध्याय 9, “Error Handling”। एक भाषा जो पुनर्प्राप्ति योग्य errors (`Result`) को अपुनर्प्राप्ति योग्य (`panic!`) से अलग करती है, जो इस निर्णय के लिए एक उपयोगी मॉडल है। <https://doc.rust-lang.org/book/ch09-00-error-handling.html>
- MDN Web Docs, “Error: cause”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause>
- TypeScript दस्तावेज़ीकरण, “useUnknownInCatchVariables”। <https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables>
- Wikipedia, “Exception handling”। <https://en.wikipedia.org/wiki/Exception_handling>
