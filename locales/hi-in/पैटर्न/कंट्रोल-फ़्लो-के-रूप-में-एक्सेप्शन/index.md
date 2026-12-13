---
title: कंट्रोल फ़्लो के रूप में एक्सेप्शन
slug: कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन
category: anti-patterns
kind: anti-pattern
summary: कोड सामान्य, अपेक्षित परिणामों जैसे “नहीं मिला”, “अमान्य इनपुट”, या “loop समाप्त” को चलाने के लिए exceptions throw और catch करता है, उन्हें एक महँगे, अदृश्य goto के रूप में उपयोग करते हुए।
aliases:
  - नियंत्रण प्रवाह के रूप में अपवाद
  - प्रवाह नियंत्रण के लिए अपवाद
  - गोटो के रूप में अपवाद
  - अपेक्षित अपवाद
  - Exceptions as Control Flow
  - Exceptions for flow control
  - Using exceptions as goto
  - Expected exceptions
tags:
  - error-handling
  - exceptions
  - control-flow
  - performance
  - readability
related:
  - एरर-छिपाना
  - रिज़ल्ट-टाइप
  - ऑप्शन-टाइप
  - एरर-कोड-को-एक्सेप्शन-से-बदलें
  - स्पेशल-केस
  - पार्स-करें-वैलिडेट-नहीं
  - फ़ेल-फ़ास्ट
  - स्पैगेटी-कोड
---
# कंट्रोल फ़्लो के रूप में एक्सेप्शन

## सारांश

exceptions as control flow का मतलब उन स्थितियों को संभालने के लिए `throw` और `catch` का उपयोग करना है जो program के काम का एक सामान्य हिस्सा हैं: एक lookup जो कुछ नहीं पाता, एक form field जो validation में विफल होता है, एक loop जो अपने अंत तक पहुँच गया है। exception जहाँ से throw किया गया वहाँ से जहाँ कोई इसे संयोग से पकड़े वहाँ तक एक छिपी छलांग बन जाता है। कोड पढ़ना कठिन है क्योंकि happy path और अपेक्षित विकल्प दूर के blocks में विभाजित हैं, यह hot paths में धीमा है, और यह सबको exceptions को शोर मानने का प्रशिक्षण देता है, जो वास्तविक दोषों को चूकना आसान बनाता है।

## अन्य नाम

प्रवाह नियंत्रण के लिए अपवाद (exceptions for flow control), अधिकांश style guides में उपयोग किया वाक्यांश। “exceptions को goto के रूप में उपयोग करना”, Joel Spolsky के 2003 के तर्क के बाद कि exceptions अदृश्य निकास बिंदुओं वाले [goto](https://en.wikipedia.org/wiki/Goto) statements की तरह व्यवहार करते हैं। Joshua Bloch की *Effective Java* नियम को अपने सकारात्मक रूप में बताती है: exceptions का उपयोग केवल असाधारण स्थितियों के लिए करें।

## लक्षण

- **catch blocks जिनमें business तर्क है।** `catch` वह है जहाँ “ग्राहक नया है” पथ या “डिफ़ॉल्ट plan का उपयोग करें” पथ रहता है।
- **सामान्य परिणामों के लिए custom exceptions।** `UserNotFoundException`, `InvalidCouponException`, या `EndOfPageException`, एक दूसरे की कुछ पंक्तियों के भीतर throw और catch किए, अक्सर एक ही module में।
- **loops या callbacks से बाहर निकलने के लिए throw करना।** `forEach` या एक पुनरावर्ती खोज के अंदर एक `throw`, ठीक बाहर पकड़ा गया, क्योंकि लेखक एक प्रारंभिक निकास चाहता था।
- **check-then-act के बजाय try-then-catch** उन स्थितियों में जहाँ जाँच सस्ती और विश्वसनीय है, जैसे यह परीक्षण करना कि एक map में एक key मौजूद है या नहीं।
- **validation जो पहली समस्या पर रुकता है।** एक form एक समय में एक त्रुटि की रिपोर्ट करता है क्योंकि हर जाँच throw करती है, इसलिए user एक field ठीक करता है, submit करता है, और अगली खोजता है।
- **stack trace capture से प्रभुत्व वाले profiles।** hot loops में, exception objects बनाना (जो stack दर्ज करता है) एक मापने योग्य लागत के रूप में दिखता है।
- **debuggers जो लगातार रुकते हैं।** “सभी exceptions पर रुकें” अनुपयोगी है क्योंकि program सामान्य संचालन के दौरान हज़ारों बार throw करता है।

## कारण

- **APIs जो सामान्य परिणामों के लिए throw करते हैं।** अगर एकमात्र lookup method item लापता होने पर throw करता है, तो हर caller को catch करना होगा, और आदत फैलती है।
- **“error codes न लौटाएँ” को अति-सीखना।** [एरर कोड को एक्सेप्शन से बदलें](../एरर-कोड-को-एक्सेप्शन-से-बदलें/) वास्तविक विफलताओं के लिए अच्छी सलाह है। हर गैर-happy परिणाम पर लागू करने पर, यह अपेक्षित परिणामों को exceptions में बदलता है।
- **ग़ैर-स्थानीय निकास की सुविधा।** एक `throw` एक साथ किसी भी संख्या में nested calls से बच निकलता है, जो तब लुभावना है जब आप एक गहरी recursion या एक बहु-चरण validation रोकना चाहते हैं।
- **भाषा मुहावरे साथ ले जाए गए।** Python “अनुमति से क्षमा माँगना आसान है” ([EAFP](https://docs.python.org/3/glossary.html#term-EAFP)) को प्रोत्साहित करता है, और वहाँ exceptions अपेक्षाकृत सस्ते हैं। अन्य भाषाओं में ले जाने पर, वही शैली धीमी और कम मुहावरेदार हो सकती है।
- **“कई परिणामों में से एक” व्यक्त करने का कोई अच्छा तरीका नहीं।** union types या एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) के बिना, throw करना सफलता मान के अलावा कुछ और लौटाने का एकमात्र तरीका लगता है।

## परिणाम

- **छिपा control flow।** एक पाठक एक function के signature से नहीं देख सकता कि यह कौन से परिणाम उत्पन्न कर सकता है, या जब वे होते हैं तो control कहाँ उतरेगा। `throw` एक frame ऊपर या दस पर पकड़ा जा सकता है।
- **बिखरा तर्क।** अपेक्षित पथ और इसके विकल्प अलग blocks में रहते हैं, कभी-कभी अलग files में, इसलिए एक feature को समझने का मतलब दोनों को पढ़ना और यह जानना है कि वे कैसे जुड़ते हैं।
- **hot paths में प्रदर्शन लागत।** अधिकांश runtimes एक exception बनाते समय एक stack trace capture करते हैं, और throw करना कई optimizations को विफल करता है। लाखों records पर एक loop में, यह महत्वपूर्ण है। Microsoft के .NET डिज़ाइन दिशानिर्देश ठीक इसे इंगित करते हैं, और इसके बजाय Tester-Doer और Try-Parse patterns की सलाह देते हैं।
- **दोष अपेक्षित exceptions के बीच छिपते हैं।** जब एक `catch (e)` “नहीं मिला” संभालने के लिए है, यह एक bug से `TypeError` भी पकड़ता है, जो इस anti-pattern को [एरर छिपाना](../एरर-छिपाना/) में बदल देता है।
- **बदतर user अनुभव।** एक-समय-में-एक-त्रुटि validation बार-बार round trips के लिए मजबूर करता है।
- **शोरगुल वाली observability।** error trackers और logs उन “exceptions” से भर जाते हैं जो समस्याएँ नहीं हैं, इसलिए वास्तविक alerts अनसुने हो जाते हैं।

## उदाहरण

एक coupon सर्विस checkout पर discount codes लागू करती है। repository एक coupon लापता होने पर throw करती है, और validator हर नियम के लिए throw करता है जो यह जाँचता है।

```typescript
class CouponNotFoundError extends Error {}
class CouponInvalidError extends Error {
  constructor(readonly reason: "expired" | "minimum-not-met" | "already-used") { super(reason); }
}

interface Coupon { code: string; percentOff: number; expiresAt: Date; minimumCents: number; singleUse: boolean }
interface Cart { customerId: string; subtotalCents: number }

declare const coupons: { findByCode(code: string): Promise<Coupon | undefined> };
declare const redemptions: { hasRedeemed(customerId: string, code: string): Promise<boolean> };

async function getCoupon(code: string): Promise<Coupon> {
  const coupon = await coupons.findByCode(code);
  if (!coupon) throw new CouponNotFoundError(code);
  return coupon;
}

async function validate(coupon: Coupon, cart: Cart, now: Date): Promise<void> {
  if (coupon.expiresAt < now) throw new CouponInvalidError("expired");
  if (cart.subtotalCents < coupon.minimumCents) throw new CouponInvalidError("minimum-not-met");
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    throw new CouponInvalidError("already-used");
  }
}

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  try {
    const coupon = await getCoupon(code.trim().toUpperCase());
    await validate(coupon, cart, new Date());
    const discount = Math.round((cart.subtotalCents * coupon.percentOff) / 100);
    return { totalCents: cart.subtotalCents - discount, message: `${coupon.percentOff}% off applied` };
  } catch (e) {
    if (e instanceof CouponNotFoundError) return { totalCents: cart.subtotalCents, message: "Unknown code" };
    if (e instanceof CouponInvalidError) return { totalCents: cart.subtotalCents, message: `Code not valid: ${e.reason}` };
    return { totalCents: cart.subtotalCents, message: "Could not apply code" }; // and a bug vanishes here
  }
}
```

अज्ञात और अमान्य coupons असाधारण नहीं हैं: एक marketing अभियान के दौरान, जमा किए codes का एक बड़ा हिस्सा ग़लत टाइप या समाप्त होता है। फिर भी परिणाम `getCoupon` और `validate` के signatures में अदृश्य हैं, जो दोनों सामान्य रूप से लौटने का दावा करते हैं। `catch` में अंतिम fallback एक database outage या discount अंकगणित में एक typo को भी समाहित करता है, और इसे ग्राहक को “Could not apply code” के रूप में रिपोर्ट करता है। `applyCoupon` पढ़ने वाले एक developer को जानना होगा कि कौन से helpers कौन सी classes throw करते हैं, और type सिस्टम में कुछ भी उन्हें नहीं बताता।

## रीफ़ैक्टर किया गया समाधान

अपेक्षित परिणामों को return type का हिस्सा बनाएँ और exceptions को उन दोषों के लिए रखें जिन्हें caller उचित रूप से नहीं संभाल सकता। TypeScript में, एक [discriminated union](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions) स्वाभाविक उपकरण है: compiler फिर हर caller को हर परिणाम से निपटने के लिए मजबूर करता है।

```typescript
type CouponCheck =
  | { ok: true; coupon: Coupon }
  | { ok: false; reason: "unknown" | "expired" | "minimum-not-met" | "already-used" };

async function checkCoupon(rawCode: string, cart: Cart, now: Date): Promise<CouponCheck> {
  const coupon = await coupons.findByCode(rawCode.trim().toUpperCase());
  if (!coupon) return { ok: false, reason: "unknown" };
  if (coupon.expiresAt < now) return { ok: false, reason: "expired" };
  if (cart.subtotalCents < coupon.minimumCents) return { ok: false, reason: "minimum-not-met" };
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    return { ok: false, reason: "already-used" };
  }
  return { ok: true, coupon };
}

const messages: Record<Exclude<CouponCheck, { ok: true }>["reason"], string> = {
  unknown: "We don't recognize that code.",
  expired: "That code has expired.",
  "minimum-not-met": "Add a little more to your cart to use this code.",
  "already-used": "You've already used this code.",
};

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  // Database or network faults still throw and reach the request handler's error middleware.
  const check = await checkCoupon(code, cart, new Date());
  if (!check.ok) return { totalCents: cart.subtotalCents, message: messages[check.reason] };

  const discount = Math.round((cart.subtotalCents * check.coupon.percentOff) / 100);
  return { totalCents: cart.subtotalCents - discount, message: `${check.coupon.percentOff}% off applied` };
}

// Usage
const result = await applyCoupon("spring25", { customerId: "cus_481", subtotalCents: 8_400 });
console.log(result.message);
```

function signatures अब पूरी कहानी बताते हैं। एक नया कारण जोड़ना, मान लीजिए “region-restricted”, `messages` record को तब तक compile में विफल करता है जब तक कोई copy न लिखे। एक database outage अब “Could not apply code” में अनुवादित नहीं होता; यह प्रसारित होता है और उस दोष के रूप में रिपोर्ट किया जाता है जो यह है।

अन्य सामान्य प्रतिस्थापन:

- **जब जाँच विश्वसनीय हो तो कार्य करने से पहले जाँचें।** try-and-catch के बजाय `map.has(key)`, `Number.isFinite(x)`, या `array.length`। Fowler का refactoring catalog इसे [Replace Exception with Precheck](https://refactoring.com/catalog/replaceExceptionWithPrecheck.html) कहता है।
- **lookups के लिए “शायद” मान लौटाएँ।** “शायद मौजूद न हो” के लिए `T | undefined` या एक [ऑप्शन टाइप](../ऑप्शन-टाइप/), या एक [स्पेशल केस](../स्पेशल-केस/) object जब callers एक उपयोगी डिफ़ॉल्ट चाहते हैं।
- **पहली को throw करने के बजाय validation त्रुटियाँ एकत्र करें।** throw करने वाले exceptions को एक notification से बदलने पर Fowler का लेख दिखाता है कि हर समस्या को कैसे इकट्ठा करें और उन्हें एक साथ रिपोर्ट करें। और भी बेहतर, [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): अविश्वसनीय input को एक बार एक typed मान में बदलें, या तो मान या समस्याओं की एक सूची लौटाते हुए।
- **भाषा के अपने निकासों का उपयोग करें।** `forEach` से बाहर throw करने के बजाय `break` या `return` के साथ `for...of`, `Array.prototype.some`, `find`, या एक labeled `break`।

विपरीत चरम पर न झूलने में सावधान रहें। वास्तविक दोषों (एक टूटा invariant, एक अप्राप्य database, एक programming त्रुटि) को अभी भी throw करना चाहिए। उनके लिए एक result object लौटाना बस error codes को फिर से बनाता है, और callers उन्हें अनदेखा करेंगे।

## कब उपयोग करें

ग़ैर-घातक परिणामों के लिए exceptions कुछ मामलों में एक उचित, जानबूझकर चुनाव हैं:

- **जब भाषा मुहावरा इसकी अपेक्षा करता है।** पायथन का इटरेशन प्रोटोकॉल एक विशेष अपवाद के साथ समाप्त होता है, और ईएएफ़पी शैली वहाँ मुहावरेदार और सस्ती है। उस भाषा का पालन करें जिसमें आप लिख रहे हैं।
- **जब पहले जाँचना एक रेस प्रस्तुत करता है।** यह परीक्षण करना कि एक फ़ाइल मौजूद है और फिर उसे खोलना एक जाँच-समय से उपयोग-समय बग है; इसे खोलना और “नहीं मिला” पकड़ना सही है।
- **जब परिणाम दुर्लभ है और कॉलर दूर है।** पहली घातक सिंटैक्स त्रुटि पर एक गहराई से नेस्टेड पार्सर या एक लंबी गणना को एक अकेले थ्रो के साथ रोकना, शीर्ष स्तर पर पकड़ा गया, हर फ़्रेम के ज़रिए एक परिणाम पिरोने से अधिक स्पष्ट हो सकता है।
- **थ्रो करने वाले एपीआई के साथ सीमाओं पर।** जेसन पार्सिंग विकृत इनपुट पर थ्रो करती है; इसे एक बार एक फ़ंक्शन में लपेटना जो एक परिणाम लौटाता है सही कदम है, और उस रैपर के अंदर का प्रयास-पकड़ ठीक है।
- **जब फ़्रेमवर्क डिज़ाइन से प्रवाह के लिए अपवादों का उपयोग करता है।** कुछ वेब फ़्रेमवर्क अनुरोध हैंडलिंग को छोटा करने के लिए थ्रो किए गए रिस्पॉन्स या रीडायरेक्ट का उपयोग करते हैं। फ़्रेमवर्क के साथ काम करें, और पैटर्न को सीमित रखें।

## कब उपयोग न करें

- **उन परिणामों के लिए जो नियमित रूप से होते हैं**, जैसे लापता records, अमान्य user input, या अस्वीकृत payments।
- **hot loops या उच्च-throughput पथों में**, जहाँ exception निर्माण और unwinding लागतें जुड़ती हैं।
- **loops, callbacks, या recursion से जल्दी निकलने के लिए** जब भाषा `break`, `return`, या short-circuiting methods प्रदान करती है।
- **जब catch स्थल व्यापक है।** एक catch जो आपके अपेक्षित exception को संभालता है अप्रत्याशित वालों को भी पकड़ेगा।
- **जब परिणाम type में दृश्य होना चाहिए।** अगर callers को इसे संभालना होगा, तो इसे return type में रखें ताकि compiler उन्हें मजबूर कर सके।
- **validation के लिए जहाँ users को एक साथ सभी समस्याएँ देखने से लाभ होता है।**

## संबंधित पैटर्न

- [एरर छिपाना](../एरर-छिपाना/): बार-बार का साथी। अपेक्षित exceptions संभालने के लिए लिखे व्यापक catches वास्तविक दोषों को भी निगल जाते हैं।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) और [ऑप्शन टाइप](../ऑप्शन-टाइप/): types जो signatures में अपेक्षित परिणामों को स्पष्ट बनाते हैं।
- [एरर कोड को एक्सेप्शन से बदलें](../एरर-कोड-को-एक्सेप्शन-से-बदलें/): विपरीत दिशा में refactoring, वास्तविक विफलताओं के लिए सही और सामान्य परिणामों पर लागू होने पर अति-उपयोग किया।
- [स्पेशल केस](../स्पेशल-केस/): “लापता” या “अज्ञात” के लिए एक polymorphic object जो nulls और exceptions दोनों से बचता है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सीमा पर अमान्य input को data के रूप में संभालने का एक तरीका।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): exceptions इसके लिए सही उपकरण हैं, वास्तविक दोषों पर तुरंत रुकना।
- [स्पैगेटी कोड](../स्पैगेटी-कोड/): frames के पार exception-संचालित छलांगें असंरचित goto के समान उलझा प्रवाह उत्पन्न करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। item “Use exceptions only for exceptional conditions” इस नियम का प्रामाणिक कथन है, एक array loop द्वारा चित्रित जो एक out-of-bounds exception पकड़कर समाप्त होता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। असाधारण समस्याओं के लिए exceptions का उपयोग करने की सलाह देता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Exception with Precheck और Replace Error Code with Exception शामिल हैं। <https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler, “Replacing Throwing Exceptions with Notification in Validations”, martinfowler.com, 2014। <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Microsoft Learn, “Exceptions and Performance”, .NET Framework Design Guidelines। Tester-Doer और Try-Parse patterns का वर्णन करता है। <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/exceptions-and-performance>
- Joel Spolsky, “Exceptions”, Joel on Software, 13 अक्टूबर 2003। <https://www.joelonsoftware.com/2003/10/13/13/>
- Python दस्तावेज़ीकरण, Glossary प्रविष्टि “EAFP”। <https://docs.python.org/3/glossary.html>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, “Exception handling”। <https://en.wikipedia.org/wiki/Exception_handling>
