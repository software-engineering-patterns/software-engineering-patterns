---
title: लिस्कोव प्रतिस्थापन सिद्धांत
slug: लिस्कोव-प्रतिस्थापन-सिद्धांत
category: principles
kind: principle
summary: एक सबटाइप को अपने सुपरटाइप के हर वादे का सम्मान करना चाहिए, ताकि सुपरटाइप के विरुद्ध लिखा गया कोड किसी भी सबटाइप को सौंपे जाने पर काम करता रहे।
aliases:
  - लिस्कोव प्रतिस्थापन सिद्धांत
  - प्रतिस्थापन योग्यता
  - व्यवहारात्मक सबटाइपिंग
  - LSP
  - Substitutability
  - Behavioral subtyping
tags:
  - solid
  - subtyping
  - contracts
  - object-oriented-design
related:
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
  - अस्वीकृत-विरासत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - ओपन-क्लोज़्ड-सिद्धांत
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - सबक्लास-को-डेलिगेट-से-बदलें
  - सुपरक्लास-को-डेलिगेट-से-बदलें
  - नल-ऑब्जेक्ट
---
# लिस्कोव प्रतिस्थापन सिद्धांत

## सारांश

लिस्कोव प्रतिस्थापन सिद्धांत (LSP) कहता है कि अगर कोड एक टाइप के साथ काम करता है, तो उसे उस टाइप के हर सबटाइप के साथ काम करते रहना चाहिए, यह जाने बिना कि उसके पास कौन-सा है। एक सबटाइप जो कंपाइल होता है अपने आप एक मान्य सबटाइप नहीं है: उसे वैसा व्यवहार भी करना पड़ता है जैसा सुपरटाइप के कॉलर से वादा किया गया था। जब ऐसा नहीं होता, तो कॉलर कंक्रीट टाइप जाँचने लगते हैं, विशेष मामले फैलते हैं, और पॉलीमॉर्फ़िज़्म अपनी क़ीमत चुकाना बंद कर देता है।

## कथन

Barbara Liskov ने अपने 1987 के OOPSLA मुख्य भाषण, “Data Abstraction and Hierarchy”, में यह विचार अनौपचारिक रूप से कहा:

> यहाँ जो चाहिए वह कुछ ऐसा प्रतिस्थापन गुण है: अगर टाइप S के हर ऑब्जेक्ट o1 के लिए टाइप T का एक ऑब्जेक्ट o2 है ऐसा कि T के संदर्भ में परिभाषित सभी प्रोग्राम P के लिए, o1 को o2 के स्थान पर रखने पर P का व्यवहार अपरिवर्तित रहता है, तो S, T का एक सबटाइप है।

Liskov और Jeannette Wing ने इसे “A Behavioral Notion of Subtyping” (1994) में सटीक बनाया:

> मान लीजिए φ(x) टाइप T के ऑब्जेक्ट x के बारे में सिद्ध करने योग्य एक गुण है। तब φ(y) टाइप S के ऑब्जेक्ट y के लिए सत्य होना चाहिए जहाँ S, T का एक सबटाइप है।

Robert C. Martin का छोटा इंजीनियरिंग संस्करण है: सबटाइप अपने बेस टाइप के स्थान पर रखे जाने योग्य होने चाहिए। यह SOLID में “L” है।

## उत्पत्ति

[Barbara Liskov](https://en.wikipedia.org/wiki/Barbara_Liskov) ने पूरे 1970 के दशक में डेटा एब्स्ट्रैक्शन पर काम किया, CLU भाषा सहित। 1980 के दशक के मध्य तक, ऑब्जेक्ट-ओरिएंटेड भाषाएँ इनहेरिटेंस का दो अलग उद्देश्यों के लिए उपयोग कर रही थीं: कार्यान्वयन साझा करना और यह घोषित करना कि एक टाइप दूसरे का एक प्रकार है। उनके मुख्य भाषण ने तर्क दिया कि इन्हें अलग रखा जाना चाहिए, और पदानुक्रम तर्क के लिए तभी उपयोगी है जब सबटाइप अपने सुपरटाइप की तरह व्यवहार करें।

Wing के साथ 1994 के पेपर ने “की तरह व्यवहार” को स्पेसिफ़िकेशन के ज़रिए औपचारिक बनाया: प्रीकंडीशन, पोस्टकंडीशन, इनवेरिएंट, और एक नई “इतिहास बाध्यता” जो सीमित करती है कि एक सबटाइप की स्टेट कैसे विकसित हो सकती है। लगभग उसी समय, Bertrand Meyer के [Design by Contract](https://en.wikipedia.org/wiki/Design_by_contract) ने अभ्यासकर्ताओं को Eiffel में फिर से परिभाषित मेथड के लिए मेल खाते नियम दिए। Martin ने 1996 के एक *C++ Report* लेख में और *Agile Software Development* (2002) में सिद्धांत को रोज़मर्रा के ऑब्जेक्ट-ओरिएंटेड डिज़ाइन में लाया, जहाँ आयत और वर्ग का उदाहरण मानक उदाहरण बन गया। वह उदाहरण [वृत्त-दीर्घवृत्त समस्या](https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem) का एक संस्करण है।

## व्याख्या

एक टाइप चेकर में [सबटाइपिंग](https://en.wikipedia.org/wiki/Subtyping) सिग्नेचर के बारे में है: क्या सबटाइप में संगत पैरामीटर और रिटर्न टाइप के साथ सही मेथड हैं? LSP व्यवहार के बारे में है: क्या सबटाइप उन वादों को निभाता है जिन पर कॉलर निर्भर हैं? एक टाइप चेकर पहले को सत्यापित कर सकता है और दूसरे को नहीं।

व्यवहारात्मक नियम एक मेथड और उसके कॉलर के बीच एक अनुबंध के रूप में याद रखना सबसे आसान है:

- **प्रीकंडीशन मज़बूत नहीं की जा सकतीं।** अगर सुपरटाइप कोई भी धनात्मक राशि स्वीकार करता है, तो सबटाइप यह माँग नहीं कर सकता कि राशि पूरे शेष के बराबर हो। कॉलर नहीं जानते कि उन्हें सख़्त नियम संतुष्ट करना है।
- **पोस्टकंडीशन कमज़ोर नहीं की जा सकतीं।** अगर सुपरटाइप एक रिफ़ंड पहचानकर्ता लौटाने का वादा करता है, तो सबटाइप `undefined` नहीं लौटा सकता या चुपचाप कुछ नहीं कर सकता।
- **इनवेरिएंट बनाए रखे जाने चाहिए।** अगर सुपरटाइप गारंटी देता है कि शेष कभी ऋणात्मक नहीं होता, तो सबटाइप को भी देनी चाहिए।
- **इतिहास बाध्यता।** एक सबटाइप को ऐसे स्टेट बदलावों की अनुमति नहीं देनी चाहिए जिन्हें सुपरटाइप मना करता है। एक अपरिवर्तनीय `Money` टाइप का एक परिवर्तनशील सबटाइप नहीं हो सकता, क्योंकि एक वैल्यू पकड़े रखने वाला कोड उसे बदलते देखेगा।
- **कोई नए आश्चर्यजनक एक्सेप्शन नहीं।** एक ऐसा एरर टाइप फेंकना जिसका सुपरटाइप कभी उल्लेख नहीं करता, भेष में एक कमज़ोर पोस्टकंडीशन है।

सिग्नेचर नियम उसी विचार से निकलते हैं: पैरामीटर टाइप चौड़े किए जा सकते हैं (कॉन्ट्रावेरिएंस) और रिटर्न टाइप संकीर्ण किए जा सकते हैं (कोवेरिएंस)। देखें [कोवेरिएंस और कॉन्ट्रावेरिएंस](https://en.wikipedia.org/wiki/Covariance_and_contravariance_(computer_science))। TypeScript यहाँ नरम है: मेथड सिंटैक्स से घोषित मेथड `strictFunctionTypes` के तहत भी बाइवेरिएंट रूप से जाँचे जाते हैं, इसलिए कंपाइलर कुछ ऐसे सबटाइप स्वीकार करेगा जो असंगत हैं। यह व्यवहारात्मक अनुशासन को कम नहीं, अधिक महत्वपूर्ण बनाता है।

यह सुव्यवस्था से परे क्यों मायने रखता है? क्योंकि [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) इस पर निर्भर करता है। एक क्लाइंट संशोधन के लिए तभी बंद रह सकता है जब हर नया कार्यान्वयन अपेक्षा के अनुसार व्यवहार करे। जैसे ही एक सबटाइप गलत व्यवहार करता है, क्लाइंट में एक `instanceof` जाँच उगती है, और हर भावी सबटाइप को भी एक की ज़रूरत पड़ सकती है।

## उदाहरण

एक भुगतान मॉड्यूल उन तरीकों को मॉडल करता है जिनसे एक ग्राहक एक ऑर्डर के लिए भुगतान कर सकता है। बेस अनुबंध कहता है कि एक कैप्चर किया गया भुगतान आंशिक या पूर्ण रूप से रिफ़ंड किया जा सकता है।

```typescript
interface RefundReceipt {
  refundId: string;
  amountCents: number;
}

/**
 * Contract:
 * - pre: 0 < amountCents <= capturedCents - refundedCents
 * - post: returns a receipt for exactly amountCents; refundedCents increases by amountCents
 */
abstract class CapturedPayment {
  protected refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number) {}

  get refundedCents(): number { return this.refunded; }

  async refund(amountCents: number): Promise<RefundReceipt> {
    if (amountCents <= 0 || amountCents > this.capturedCents - this.refunded) {
      throw new RangeError(`Invalid refund amount ${amountCents}`);
    }
    const refundId = await this.issueRefund(amountCents);
    this.refunded += amountCents;
    return { refundId, amountCents };
  }

  protected abstract issueRefund(amountCents: number): Promise<string>;
}

interface CardProcessor { refund(orderId: string, amountCents: number): Promise<string> }
interface StoreCreditLedger { reverseFull(orderId: string): Promise<string> }

class CardPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly processor: CardProcessor) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number) { return this.processor.refund(this.orderId, amountCents); }
}

// Violates LSP: strengthens the precondition to "full amount only".
class StoreCreditPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly ledger: StoreCreditLedger) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number): Promise<string> {
    if (amountCents !== this.capturedCents) {
      throw new Error("Store credit can only be reversed in full");
    }
    return this.ledger.reverseFull(this.orderId);
  }
}
```

वापसी सर्विस `CapturedPayment` के विरुद्ध लिखी और टेस्ट की गई थी। एक ग्राहक तीन में से एक आइटम लौटाता है, और सर्विस उस आइटम की क़ीमत रिफ़ंड करती है:

```typescript
async function refundReturnedItem(payment: CapturedPayment, itemPriceCents: number) {
  const receipt = await payment.refund(itemPriceCents);
  return `Refunded ${receipt.amountCents / 100} USD (ref ${receipt.refundId})`;
}
```

यह कार्ड के लिए काम करता है और स्टोर क्रेडिट के लिए विफल होता है, रनटाइम पर, वापसी डेस्क पर एक ग्राहक के लिए। ललचाने वाला सुधार वापसी सर्विस में एक टाइप जाँच है:

```typescript
// The smell: the client now knows about a concrete subtype.
async function refundReturnedItemPatched(payment: CapturedPayment, itemPriceCents: number) {
  if (payment instanceof StoreCreditPayment) {
    throw new Error("TODO: issue a new store credit instead"); // special case number one of many
  }
  return refundReturnedItem(payment, itemPriceCents);
}
```

वह जाँच रद्दीकरण फ़्लो, चार्जबैक फ़्लो और एडमिन टूल में कॉपी की जाएगी। हर नए भुगतान प्रकार का उन सभी के विरुद्ध ऑडिट करना पड़ेगा। पदानुक्रम ने मदद करना बंद कर दिया है।

असली समस्या यह है कि स्टोर क्रेडिट व्यवहारात्मक अर्थ में कभी `CapturedPayment` नहीं था। सुधार अनुबंध से सच बुलवाना है। यहाँ, “एक भुगतान का हिस्सा रिफ़ंड करना” और “ग्राहक को क्षतिपूर्ति देना” अलग क्षमताएँ हैं, और मॉडल को यह कहना चाहिए।

```typescript
type Compensation =
  | { kind: "refunded"; refundId: string; amountCents: number }
  | { kind: "credited"; creditId: string; amountCents: number };

// The contract every payment method can actually keep.
interface PaymentMethod {
  readonly orderId: string;
  readonly capturedCents: number;
  /** pre: 0 < amountCents <= remaining. post: customer is compensated for exactly amountCents. */
  compensate(amountCents: number): Promise<Compensation>;
}

class CardPaymentMethod implements PaymentMethod {
  private refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly processor: CardProcessor) {}

  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.refunded);
    const refundId = await this.processor.refund(this.orderId, amountCents);
    this.refunded += amountCents;
    return { kind: "refunded", refundId, amountCents };
  }
}

interface StoreCreditIssuer { issueCredit(orderId: string, amountCents: number): Promise<string> }

class StoreCreditMethod implements PaymentMethod {
  private compensated = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly credits: StoreCreditIssuer) {}

  // Same precondition, same postcondition: partial amounts are honored by issuing new credit.
  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.compensated);
    const creditId = await this.credits.issueCredit(this.orderId, amountCents);
    this.compensated += amountCents;
    return { kind: "credited", creditId, amountCents };
  }
}

function assertRefundable(amountCents: number, remainingCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remainingCents) {
    throw new RangeError(`Invalid amount ${amountCents}; ${remainingCents} remaining`);
  }
}

// The client is substitutable again: no type checks.
async function compensateReturnedItem(payment: PaymentMethod, itemPriceCents: number): Promise<string> {
  const result = await payment.compensate(itemPriceCents);
  return result.kind === "refunded"
    ? `Refunded ${result.amountCents / 100} USD (ref ${result.refundId})`
    : `Issued ${result.amountCents / 100} USD store credit (ref ${result.creditId})`;
}
```

पोस्टकंडीशन अब है “ग्राहक को ठीक इसी राशि की क्षतिपूर्ति मिलती है”, जिसे दोनों कार्यान्वयन निभाते हैं। उनके बीच का अंतर एक एक्सेप्शन में छिपे होने के बजाय परिणाम टाइप में दिखाई देता है, जहाँ क्लाइंट उसे स्पष्ट रूप से संभाल सकता है।

एक अनुबंध टेस्ट प्रतिस्थापन योग्यता को लागू करने योग्य बनाता है। हर कार्यान्वयन वही सूट चलाता है:

```typescript
type Factory = (capturedCents: number) => PaymentMethod;

export async function paymentMethodContract(make: Factory, assert: (ok: boolean, msg: string) => void) {
  const p = make(10_000);
  const first = await p.compensate(2_500);
  assert(first.amountCents === 2_500, "partial compensation returns the exact amount");
  await p.compensate(7_500);
  let rejected = false;
  try { await p.compensate(1); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, "over-compensation is rejected with RangeError");
}
```

## कब उपयोग करें

- आप एक क्लास पदानुक्रम या एक इंटरफ़ेस डिज़ाइन कर रहे हैं जिसे कई कार्यान्वयन साझा करेंगे।
- क्लाइंट कोड में एक पॉलीमॉर्फ़िक टाइप के विरुद्ध `instanceof` जाँच, टाइप-कोड switch, या “अगर यह विशेष वाला है” शाखाएँ हैं।
- एक सबक्लास “not supported” फेंकने, कुछ न करने, या एक प्लेसहोल्डर लौटाने के लिए एक मेथड ओवरराइड करती है।
- आप एक प्लगइन या एक्सटेंशन अनुबंध बनाए रखते हैं जिसे तीसरे पक्ष लागू करते हैं।
- आप एक ऐसी सबक्लास की समीक्षा कर रहे हैं जो सत्यापन कड़ा करती है, आवश्यक सेटअप चरण जोड़ती है, या बदलती है कि उसकी स्टेट कब बदली जा सकती है।

## कब उपयोग न करें

- आप प्रतिस्थापन के किसी इरादे के बिना कोड का पुनः उपयोग कर रहे हैं, उदाहरण के लिए एक private हेल्पर क्लास। कंपोज़िशन का उपयोग करें, और LSP कभी सामने नहीं आता।
- रूपों का एक बंद समूह एक [भेदित यूनियन](https://en.wikipedia.org/wiki/Tagged_union) के रूप में बेहतर मॉडल होता है जिसे क्लाइंट संपूर्ण रूप से संभालता है, सम्मान करने के लिए किसी साझा व्यवहारात्मक अनुबंध के बिना।
- टेस्ट डबल जो विफलताओं का अनुकरण करने के लिए जानबूझकर अनुबंध तोड़ते हैं। वे टेस्ट के उपकरण हैं, प्रोडक्शन सबटाइप नहीं।
- फेंकने योग्य प्रोटोटाइप जहाँ अभी कोई क्लाइंट एब्स्ट्रैक्शन पर निर्भर नहीं है।

## सिद्धांत को लागू करना

1. **अनुबंध लिख लें।** हर मेथड के लिए, उसकी प्रीकंडीशन, पोस्टकंडीशन, इनवेरिएंट और वे एरर नोट करें जो वह उठा सकता है। टिप्पणियाँ, टाइप और [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) असर्शन सभी मदद करते हैं।
2. **सबटाइप की समीक्षा अनुबंध के विरुद्ध करें, सिग्नेचर के नहीं।** पूछें: क्या यह वह सब स्वीकार करता है जो बेस स्वीकार करता है? क्या यह कम से कम उतना वादा करता है? क्या इसकी स्टेट उन तरीकों से बदल सकती है जिन्हें बेस मना करता है?
3. **एक साझा अनुबंध टेस्ट सूट चलाएँ** हर कार्यान्वयन के विरुद्ध, जैसा उदाहरण में।
4. **जब एक सबटाइप अनुबंध नहीं निभा सकता, तो मॉडल बदलें।** इंटरफ़ेस बाँटें ([इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/)), परिणाम टाइप चौड़ा करें ताकि भिन्नता स्पष्ट हो, या [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) या [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) का उपयोग करके इनहेरिटेंस को डेलिगेशन से बदलें।
5. **कार्यान्वयन इनहेरिटेंस के बजाय इंटरफ़ेस को प्राथमिकता दें।** कोड विरासत में लेना एक सबक्लास को ऐसे विवरणों से बाँधता है जिनका वह शायद सम्मान न कर सके। देखें [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/)।
6. **एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) का उपयोग केवल तब करें जब “कुछ न करना” अनुबंध की एक वैध पूर्ति हो**, उससे बचने का तरीका नहीं।

## गलत उपयोग और सीमाएँ

- **असली दुनिया में “is-a” को प्रमाण मानना।** ज्यामिति में एक वर्ग एक आयत है, और एक परिवर्तनशील `Square` एक प्रतिस्थापन योग्य परिवर्तनशील `Rectangle` नहीं है, क्योंकि चौड़ाई को स्वतंत्र रूप से सेट करना आयत के अनुबंध का हिस्सा है। सबटाइपिंग कोड में वादों के बारे में है, संज्ञाओं के वर्गीकरण के बारे में नहीं।
- **एक समान व्यवहार की माँग करना।** सबटाइप को अलग होना होता है। एक कार्ड रिफ़ंड और एक स्टोर क्रेडिट अलग चीज़ें करते हैं। LSP केवल यह माँगता है कि वे उन वादों को निभाएँ जिन पर क्लाइंट निर्भर है।
- **बहुत अस्पष्ट अनुबंध।** अगर बेस टाइप कुछ वादा नहीं करता, तो हर सबटाइप तुच्छ रूप से अनुपालन करता है और क्लाइंट फिर भी टूटते हैं। कम निर्दिष्ट अनुबंध एक डिज़ाइन समस्या हैं, LSP पास नहीं।
- **बहुत सख़्त अनुबंध।** एक बेस टाइप जो एक विशिष्ट निष्पादन समय या विशिष्ट आंतरिक साइड इफ़ेक्ट का वादा करता है, वैध भिन्नता के लिए कोई जगह नहीं छोड़ता।
- **कंपाइलर पर अत्यधिक निर्भरता।** TypeScript की संरचनात्मक टाइपिंग और मेथड बाइवेरिएंस कुछ सिग्नेचर समस्याएँ पकड़ते हैं और व्यवहारात्मक समस्याओं को पूरी तरह चूक जाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लाइंट विशेष मामलों के बिना कोई भी कार्यान्वयन उपयोग कर सकते हैं | स्पष्ट, सोचे-समझे अनुबंध चाहिए |
| Open-Closed Principle को प्राप्त करने योग्य बनाता है | एक सहज लेकिन गलत पदानुक्रम के फिर से डिज़ाइन को मजबूर कर सकता है |
| अनुबंध टेस्ट टूटे कार्यान्वयनों को जल्दी पकड़ते हैं | कुछ असली दुनिया की भिन्नता को एक अनुबंध में व्यक्त करना असुविधाजनक है |
| कोड में बिखरी `instanceof` जाँचें हटाता है | भिन्नता उजागर करने के लिए परिणाम टाइप चौड़ा करना क्लाइंट में संचालन जोड़ता है |
| प्लगइन और तीसरे पक्ष के कार्यान्वयन स्वीकार करना सुरक्षित हो जाता है | व्यवहारात्मक नियमों को एक टाइप सिस्टम पूरी तरह नहीं जाँच सकता |

केंद्रीय तनाव पुनः उपयोग और ईमानदारी के बीच है। इनहेरिटेंस आपको कोड उधार लेने या एक पदानुक्रम में फ़िट होने के लिए “यह उसका एक प्रकार है” कहने को आमंत्रित करता है, और लागत बाद में उन क्लाइंट में दिखती है जो एब्स्ट्रैक्शन पर भरोसा नहीं कर सकते। LSP आपसे एक सुविधाजनक अनुबंध के बजाय, जिसे कुछ कार्यान्वयन चुपचाप तोड़ते हैं, एक छोटा, सच्चा अनुबंध, या पूरी तरह एक अलग मॉडल स्वीकार करने को कहता है।

## संबंधित पैटर्न

- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): वे प्रीकंडीशन, पोस्टकंडीशन और इनवेरिएंट देता है जिनमें LSP व्यक्त किया जाता है।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): एक ऐसी सबक्लास की कोड गंध जो वह नहीं चाहती जो उसे विरासत में मिलता है, एक आम LSP चेतावनी संकेत।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): प्रतिस्थापन योग्यता का दावा किए बिना कोड का पुनः उपयोग करके आकस्मिक सबटाइपिंग से बचाता है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): क्लाइंट को बंद रखने के लिए LSP पर निर्भर करता है।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): एक चौड़े इंटरफ़ेस को बाँटना अक्सर उन मेथड को हटा देता है जिनका एक सबटाइप सम्मान नहीं कर सकता।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) और [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): ऐसी रीफ़ैक्टरिंग जो LSP का उल्लंघन करने वाले पदानुक्रम को पलटती हैं।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): एक वैध विकल्प केवल तब जब कुछ न करना अनुबंध को संतुष्ट करता हो।

## संदर्भ और आगे पढ़ने के लिए

- Barbara Liskov, “Data Abstraction and Hierarchy”, OOPSLA '87 में मुख्य भाषण, *ACM SIGPLAN Notices* 23(5), 1988 में प्रकाशित। <https://doi.org/10.1145/62139.62141>
- Barbara H. Liskov और Jeannette M. Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems* 16(6), 1994। <https://doi.org/10.1145/197320.197383>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Design by Contract और पुनर्परिभाषा के नियमों को कवर करती है।
- Robert C. Martin, “The Liskov Substitution Principle”, *C++ Report*, 1996।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, अध्याय 9, “LSP: The Liskov Substitution Principle”। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Refused Bequest और डेलिगेट रीफ़ैक्टरिंग को कवर करती है। <https://martinfowler.com/books/refactoring.html>
- Wikipedia, “Liskov substitution principle”। <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, “Circle-ellipse problem”। <https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem>
