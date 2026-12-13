---
title: परिवर्तनशील डेटा
slug: परिवर्तनशील-डेटा
category: code-smells
kind: code-smell
summary: data जो निर्माण के बाद अपनी जगह पर बदला जाता है, उस स्थान से दूर के कोड द्वारा जहाँ इसे पढ़ा जाता है, ताकि एक program का एक भाग चुपचाप दूसरे को तोड़ दे।
aliases:
  - परिवर्तनशील डेटा
  - म्यूटेबल डेटा
  - साझा परिवर्तनशील स्थिति
  - Mutable Data
  - Shared Mutable State
tags:
  - state
  - immutability
  - refactoring
  - side-effects
related:
  - ग्लोबल-डेटा
  - अपरिवर्तनीय-ऑब्जेक्ट
  - वैल्यू-ऑब्जेक्ट
  - प्योर-फ़ंक्शन
  - वेरिएबल-एनकैप्सुलेट-करें
  - क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
  - व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें
  - कॉपी-ऑन-राइट
---
# परिवर्तनशील डेटा

## सारांश

Mutable Data वह स्थिति है जो अपनी जगह पर update होती है: एक object जिसके fields फिर से असाइन होते हैं, एक array जिसमें push या sort किया जाता है, एक variable जो अलग अर्थों के साथ कई बार फिर से असाइन होता है। परिवर्तन अपने आप में ग़लत नहीं है, लेकिन हर in-place बदलाव एक [side effect](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) है जिसकी अन्य कोड शायद अपेक्षा न करे। Fowler और Beck ने इस smell को *Refactoring* के दूसरे संस्करण में जोड़ा, functional programming दृष्टिकोण से प्रभावित कि data बिल्कुल नहीं बदलना चाहिए, और उनकी सलाह किसी भी परिवर्तन के scope को जितना कसकर हो सके सीमित करना है।

## लक्षण

- functions जो एक object लेते हैं और इसे संशोधित करते हैं, फिर इसे लौटाते भी हैं, इसलिए callers नहीं बता सकते कि उन्हें एक प्रति मिली या नहीं।
- कहीं और से आए arrays पर in-place methods (`sort`, `reverse`, `splice`, `push`) की calls।
- संग्रहीत मान जिनकी अन्य मानों से गणना की जा सकती है (उन पंक्तियों के बगल में एक `total` field जिनका यह योग करता है), हाथ से अद्यतन रखे गए।
- एक function के दौरान कई उद्देश्यों के लिए फिर से असाइन किया गया एक variable।
- objects पर setters जो निर्माण के बाद नहीं बदलने चाहिए, जैसे एक order का ID या एक payment की राशि।
- bugs जो एक रक्षात्मक प्रति जोड़ने पर ग़ायब हो जाते हैं, या जो केवल तब दिखते हैं जब एक ही object दो features द्वारा उपयोग किया जाता है।
- “दूरी पर डरावनी क्रिया”: एक मान बदलता है और debugger एक ऐसे module में write होते दिखाता है जिस पर आपको संदेह नहीं था।

## यह नुकसानदेह क्यों है

जब एक program के दो भाग एक ही object के references रखते हैं, एक reference के ज़रिए किया गया बदलाव दूसरे के ज़रिए दिखता है। यह [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)) है, और Fowler का “AliasingBug” लेख वर्णन करता है कि यह कितना आश्चर्यजनक है जब कोड का एक टुकड़ा एक मान update करता है जिसे दूसरा टुकड़ा अपना मानता था।

- **स्थानीय तर्क विफल होता है।** यह जानने के लिए कि पंक्ति 40 पर एक मान क्या है, आपको कोड के हर उस टुकड़े को जानना होगा जो इसके निर्माण के बाद से इसे बदल सकता था, अन्य modules में कोड सहित जो एक reference रखता है।
- **bugs क्रम पर निर्भर करते हैं।** दो functions को अलग क्रम में call करना, या एक को दो बार call करना, अलग परिणाम उत्पन्न करता है। idempotent operations चुपचाप idempotent होना बंद कर देते हैं।
- **व्युत्पन्न data बासी हो जाता है।** अगर `totalCents` हाथ से संग्रहीत और अद्यतन होता है, तो एक भूला update इसे ग़लत बना देता है। पंक्तियाँ बदलने वाले हर नए कोड path को total याद रखना होगा।
- **concurrency कठिन हो जाती है।** साझा परिवर्तनशील स्थिति को threads के बीच locks या अन्य समन्वय की ज़रूरत है। अपरिवर्तनीय data स्वतंत्र रूप से साझा किया जा सकता है।
- **caching और बदलाव पहचान टूटते हैं।** memoization और React जैसे user interface frameworks बदलाव का पता लगाने के लिए references की तुलना करते हैं। एक object को अपनी जगह पर बदलना reference को वही रखता है, इसलिए बदलाव पर ध्यान नहीं जाता।

परिवर्तन बदतर होता जाता है जैसे-जैसे इसका scope बढ़ता है। दस-पंक्ति loop में एक स्थानीय counter हानिरहित है। व्यापक रूप से साझा object पर एक field, कई features द्वारा बदला गया, एक बारूदी सुरंग है। सबसे बुरा मामला [ग्लोबल डेटा](../ग्लोबल-डेटा/) है जो परिवर्तनशील भी है।

## कारण

- **imperative आदतें और defaults।** JavaScript, TypeScript, Java, और कई अन्य भाषाओं में, objects और arrays default रूप से परिवर्तनशील हैं, और सबसे छोटा कोड अक्सर बदलता है।
- **प्रदर्शन धारणाएँ।** कॉपी करना बेकार लगता है। अधिकांश business data के लिए लागत छोटी है, और संरचनात्मक साझाकरण इसे और छोटा बनाता है।
- **संग्रहीत व्युत्पन्न मान।** एक गणना किए मान को संग्रहीत करना इसकी फिर से गणना से बचने का एक सरल तरीका है, जब तक inputs बदलते हैं और संग्रहीत मान नहीं।
- **अनुबंधों के बिना reference द्वारा पास किए objects।** एक सादे TypeScript signature में कुछ भी नहीं कहता कि क्या एक function अपने argument को संशोधित करेगा।
- **Builder-शैली विकास।** एक object चरण दर चरण configure होकर जीवन शुरू करता है और निर्माण के बहुत बाद तक अपने setters रखता है।

## उदाहरण

एक online store shopping cart को एक session में रखता है। एक function एक promotion code लागू करता है। एक अन्य, बाद में product page के लिए जोड़ा गया, दिखाता है कि एक promotion कितना बचाएगा।

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface Cart {
  id: string;
  lines: CartLine[];
  appliedPromoCodes: string[];
  totalCents: number;
}

export function applyPromotion(cart: Cart, promo: Promotion): Cart {
  for (const line of cart.lines) {
    if (promo.skus.includes(line.sku)) {
      line.discountCents += Math.round(line.unitPriceCents * line.quantity * promo.rate);
    }
  }
  cart.appliedPromoCodes.push(promo.code);
  cart.totalCents = cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
  return cart;
}

// Added later, for the "you could save" banner.
export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  const before = cart.totalCents;
  const after = applyPromotion(cart, promo).totalCents;
  return before - after;
}

// Added later still, for the "cheapest items" sidebar.
const cheapestFirst = sessionCart.lines.sort((a, b) => a.unitPriceCents - b.unitPriceCents);
```

preview सही दिखता है और सही संख्या लौटाता है। यह ग्राहक के वास्तविक cart पर भी promotion लागू करता है, जो session में है। हर page view एक और छूट जोड़ता है, क्योंकि `applyPromotion` दोहराव के लिए जाँच नहीं करता, और `appliedPromoCodes` duplicates के साथ बढ़ता है। इस बीच sidebar का `sort` वास्तविक cart की पंक्तियों को फिर से क्रमित करता है, इसलिए checkout page items को उस क्रम से अलग क्रम में दिखाता है जिसमें ग्राहक ने उन्हें जोड़ा। इनमें से कोई भी function लंबा या स्पष्ट रूप से ग़लत नहीं है। समस्या यह है कि हर एक उस data को बदलता है जिसका यह स्वामी नहीं है।

यहाँ refactored संस्करण है। types `readonly` हैं, functions अपने inputs बदलने के बजाय नए मान लौटाते हैं, और total संग्रहीत करने के बजाय माँग पर गणना किया जाता है।

```typescript
interface CartLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly discountCents: number;
}

interface Cart {
  readonly id: string;
  readonly lines: readonly CartLine[];
  readonly appliedPromoCodes: readonly string[];
}

export function cartTotalCents(cart: Cart): number {
  return cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
}

export function withPromotion(cart: Cart, promo: Promotion): Cart {
  if (cart.appliedPromoCodes.includes(promo.code)) return cart;

  const lines = cart.lines.map((line) =>
    promo.skus.includes(line.sku)
      ? { ...line, discountCents: line.discountCents + Math.round(line.unitPriceCents * line.quantity * promo.rate) }
      : line,
  );
  return { ...cart, lines, appliedPromoCodes: [...cart.appliedPromoCodes, promo.code] };
}

export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  return cartTotalCents(cart) - cartTotalCents(withPromotion(cart, promo));
}

// Applying a promotion is now an explicit, visible update of the session.
session.cart = withPromotion(session.cart, promo);

// toSorted (ES2023) returns a new array and leaves the cart alone.
const cheapestFirst = session.cart.lines.toSorted((a, b) => a.unitPriceCents - b.unitPriceCents);
```

इसमें कई refactorings गईं। [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/) ने संग्रहीत total हटाया, इसलिए यह बासी नहीं हो सकता। preview के अब कोई side effects नहीं हैं, जो [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/) का लक्ष्य है। cart और इसकी पंक्तियाँ अब [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) की तरह व्यवहार करती हैं: एक को “बदलने” के लिए, आप एक नया बनाते हैं। अपरिवर्तित पंक्तियाँ कॉपी होने के बजाय पुन: उपयोग की जाती हैं, इसलिए एक update की लागत जो बदला उसके अनुपात में है। एक शेष परिवर्तन, session को नया cart असाइन करना, एक स्पष्ट स्थान पर होता है।

ध्यान दें कि `readonly` आपको क्या देता है और क्या नहीं। यह एक compile-time जाँच है: यह आपके अपने TypeScript कोड को fields में लिखने से रोकता है, और `readonly CartLine[]` type से `push` और `sort` हटा देता है। यह runtime पर object को freeze नहीं करता, और JavaScript callers या `as` casts अभी भी इसे बदल सकते हैं। अगर आपको एक runtime गारंटी चाहिए, तो development builds में `Object.freeze` (जो उथला है) का उपयोग करें, या Immer जैसी एक library जो जमे परिणाम उत्पन्न करती है।

## मददगार रीफ़ैक्टरिंग

Fowler इस smell के लिए refactorings का एक toolbox सूचीबद्ध करते हैं, हर एक सीमित करता है कि data कहाँ और कैसे बदल सकता है:

- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): सभी updates को कुछ functions के ज़रिए भेजें, ताकि आप उन्हें देख और नियंत्रित कर सकें।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): जब एक variable अलग उद्देश्यों के लिए फिर से असाइन होता है, तो हर उद्देश्य को अपना variable दें, आदर्श रूप से एक `const`।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) और [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): उस कोड को जो data update नहीं करता उस कोड से दूर खींचें जो करता है, ताकि शुद्ध भागों के बारे में अपने आप तर्क किया जा सके।
- [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/): सुनिश्चित करें कि callers को केवल एक मान पाने के लिए एक side effect trigger करने की ज़रूरत न हो।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): उन fields के लिए setters हटाएँ जो निर्माण के बाद नहीं बदलने चाहिए।
- [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/): व्युत्पन्न मानों को संग्रहीत और update करने के बजाय गणना करें।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) और [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/): data के एक टुकड़े को update कर सकने वाले कोड को एक class या एक रूपांतरण तक सीमित करें।
- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): एक साझा, update योग्य object को एक अपरिवर्तनीय मान से बदलें जो पूरी तरह बदला जाता है।

## कब उपयोग करें

परिवर्तन एक उचित विकल्प है जब:

- इसका स्कोप बहुत छोटा है: एक फ़ंक्शन के अंदर एक स्थानीय संचायक या काउंटर, किसी और के लिए अदृश्य।
- ऑब्जेक्ट का स्वामी ठीक एक घटक है और यह कभी बाहर नहीं निकलता, उदाहरण के लिए निर्माण के दौरान उपयोग किया एक बिल्डर या एक पार्सर का आंतरिक बफ़र।
- प्रोफ़ाइलिंग दिखाती है कि कॉपी करना एक वास्तविक लागत है, जैसे बड़े संख्यात्मक ऐरे, गेम लूप, या स्ट्रीमिंग पार्सर में। परिवर्तन को एक इंटरफ़ेस के पीछे एनकैप्सुलेटेड रखें जो बाहर से अपरिवर्तनीय दिखता है।
- डेटा पहचान और जीवनचक्र वाली एक इकाई है, जैसे एक डोमेन मॉडल में एक [एंटिटी](../एंटिटी/), जिसके स्थिति बदलाव ही बिंदु हैं। तब भी, इसे केवल उन मेथड के ज़रिए बदलें जो इसके अपरिवर्तनीयों की रक्षा करते हैं।
- आप जो फ़्रेमवर्क या एपीआई उपयोग करते हैं वह परिवर्तन पर बना है, जैसे डॉम, और इससे लड़ना जितना जोखिम हटाता है उससे अधिक जोड़ेगा।

## कब उपयोग न करें

परिवर्तन को हटाएँ या सीमित करें जब:

- data features, components, threads, या अनुरोधों के बीच साझा है।
- एक function एक argument संशोधित करता है जिसके बदलने की caller ने अपेक्षा नहीं की।
- data वैश्विक, cached, या एक session में रखा गया है ([ग्लोबल डेटा](../ग्लोबल-डेटा/) देखें)।
- आप एक मान संग्रहीत करते हैं जो अन्य fields से व्युत्पन्न हो सकता है।
- बदलाव पहचान references पर निर्भर करती है, जैसे React state, memoized selectors, या object पहचान द्वारा keyed caches में।
- bugs पहले ही दिखे हैं जो call क्रम पर या किसी चीज़ को दो बार call करने पर निर्भर करते हैं।

## संबंधित पैटर्न

- [ग्लोबल डेटा](../ग्लोबल-डेटा/): scope समस्या। वैश्विक और परिवर्तनशील एक साथ सबसे जोखिम भरा संयोजन है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): उन objects के लिए design pattern जो निर्माण के बाद बदल नहीं सकते।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): सामग्री द्वारा तुलना किए और संशोधित होने के बजाय बदले जाने वाले छोटे domain मान।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): functions जो कुछ भी नहीं बदलते अपरिवर्तनीय data के स्वाभाविक साथी हैं।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): एक implementation तकनीक जो data को तब तक साझा करती है जब तक कोई इसे नहीं बदलता, अपरिवर्तनीयता को सस्ता बनाते हुए।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): परिवर्तन और अन्य प्रभावों को एक सिस्टम के किनारों पर रखता है।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): Separate Query from Modifier के पीछे का सिद्धांत।
- [लेंस](../लेंस/): हाथ से लिखे spreads के बिना nested अपरिवर्तनीय संरचनाओं को update करने का एक functional उपकरण।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “AliasingBug”, martinfowler.com। <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, “ValueObject”, martinfowler.com। <https://martinfowler.com/bliki/ValueObject.html>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। “Minimize mutability” item शामिल है।
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998।
- TypeScript Handbook, “Object Types” (readonly properties)। <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, “Object.freeze()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, “Array.prototype.toSorted()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
- Immer दस्तावेज़ीकरण। <https://immerjs.github.io/immer/>
- Wikipedia, “Immutable object”। <https://en.wikipedia.org/wiki/Immutable_object>
