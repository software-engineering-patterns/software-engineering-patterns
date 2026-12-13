---
title: डुप्लिकेट कोड
slug: डुप्लिकेट-कोड
category: code-smells
kind: code-smell
summary: वही तर्क, या वही ज्ञान, एक से अधिक स्थानों पर दिखता है, इसलिए हर बदलाव को उन सभी में खोजा और संगत रूप से किया जाना होता है।
aliases:
  - डुप्लिकेट कोड
  - दोहराया कोड
  - कोड क्लोन
  - Duplicated Code
  - Duplicate Code
  - Code Clones
tags:
  - maintainability
  - refactoring
  - dry
  - code-quality
related:
  - कॉपी-पेस्ट-प्रोग्रामिंग
  - खुद-को-न-दोहराएँ
  - तीन-का-नियम
  - फ़ंक्शन-निकालें
  - मेथड-ऊपर-ले-जाएँ
  - फ़ंक्शन-को-पैरामीटराइज़-करें
  - शॉटगन-सर्जरी
  - इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें
---
# डुप्लिकेट कोड

## सारांश

[Duplicate code](https://en.wikipedia.org/wiki/Duplicate_code) वही संरचना, या वही business नियम है, जो दो या अधिक स्थानों पर लिखा गया है। हर प्रति को अलग से पढ़ना और समझना होता है, और जब नियम बदलता है, हर प्रति को उसी तरह बदलना होता है। *Refactoring* में, Martin Fowler और Kent Beck इसे smells की अपनी सूची के शीर्ष के क़रीब रखते हैं: अगर आप एक से अधिक स्थानों पर वही कोड संरचना देखते हैं, तो आपका program बेहतर होगा अगर आप उन्हें एकीकृत करने का तरीका खोजें। सूक्ष्म भाग वास्तविक दोहराव (ज्ञान का एक टुकड़ा, दो बार लिखा) को संयोगवश समानता (ज्ञान के दो टुकड़े जो आज संयोग से एक जैसे दिखते हैं) से अलग करना है।

## लक्षण

- दो functions, या एक function की दो branches, कथनों के समान अनुक्रम और नामों या literals में छोटे अंतरों के साथ।
- एक bug सुधार जिसे कई स्थानों पर लागू करना होता है, और एक बाद की bug रिपोर्ट जो “हमने इसे एक स्थान पर ठीक किया लेकिन दूसरे पर नहीं” निकलती है।
- दो संख्याएँ जिन्हें हमेशा सहमत होना चाहिए (एक quote और एक invoice, एक preview और एक पुष्टि) जो कभी-कभी सहमत नहीं होतीं।
- लगभग समान methods वाली भाई-बहन classes।
- वही validation नियम front end, API handler, और एक batch job में लागू, हर एक थोड़ा अलग।
- एक business शब्द (एक सीमा, एक शुल्क, एक स्थिति) के लिए खोज परिणाम कई files में वही स्थिरांक लौटाते हैं।
- jscpd जैसा एक clone detector, या एक static analysis tool की दोहराव रिपोर्ट, बार-बार वही blocks चिह्नित करती है।

## यह नुकसानदेह क्यों है

दोहराव दोहराए तर्क में हर बदलाव की लागत को गुणा करता है। यह स्पष्ट लागत है, और यह वास्तविक है, लेकिन यह सबसे बुरी नहीं है।

सबसे बुरी लागत **विचलन** है। प्रतियाँ बहती हैं। एक प्रति एक bug सुधार पाती है, दूसरी एक नया किनारे का मामला पाती है, तीसरी अकेली छोड़ दी जाती है। एक साल बाद, प्रतियाँ उन तरीकों से भिन्न होती हैं जिनका किसी ने इरादा नहीं किया, और कोई नहीं बता सकता कि कौन से अंतर जानबूझकर हैं। पाठकों को अब यह पता लगाने के लिए प्रतियों की पंक्ति दर पंक्ति तुलना करनी होती है कि दो shipping गणनाओं में `>=` और `>` के बीच का अंतर एक business नियम है या एक दुर्घटना।

दोहराव **अवधारणाओं को भी छिपाता है**। अगर “हम एक shipping शुल्क कैसे गणना करते हैं” तीन स्थानों पर inline लिखा है, तो codebase में shipping शुल्क नीति नामक कोई एक चीज़ नहीं है। इसके लिए परीक्षण रखने का कोई स्थान नहीं, इसे प्रलेखित करने का कोई स्थान नहीं, खोजने के लिए कोई नाम नहीं, और कोई स्पष्ट स्वामी नहीं। प्रतियों को एक साथ खींचना अक्सर एक अवधारणा प्रकट करता है जिसके लिए domain विशेषज्ञों के पास पहले से एक शब्द था।

अंत में, दोहराव **codebase को फुलाता है**, जो सब कुछ धीमा करता है: पढ़ना, समीक्षा करना, खोजना, परीक्षण करना, और compile करना।

## कारण

- **समय दबाव में कॉपी और पेस्ट।** पहले जैसा दिखने वाला एक दूसरा feature पाने का सबसे तेज़ तरीका पहले को कॉपी करना है। उस आदत का वर्णन [कॉपी-पेस्ट प्रोग्रामिंग](../कॉपी-पेस्ट-प्रोग्रामिंग/) anti-pattern में है; यह smell वह कोड है जो यह पीछे छोड़ता है।
- **समानांतर development।** दो लोग या दो टीमें एक ही समय पर उसी समस्या को हल करती हैं बिना जाने।
- **साझा कोड को छूने का डर।** मूल को बदलना इसके मौजूदा callers को तोड़ सकता है, इसलिए developer इसे कॉपी करता है और प्रति को संशोधित करता है।
- **संगठनात्मक सीमाएँ।** जो टीमें आसानी से एक दूसरे का कोड नहीं बदल सकतीं वे जो उन्हें चाहिए उसे फिर से लागू करती हैं। कभी-कभी यह सही निर्णय है (नीचे देखें)।
- **लापता अमूर्तन।** भाषा, framework, या codebase में वह अवधारणा नहीं है जो आपको साझा तर्क को एक बार व्यक्त करने देती, इसलिए लोग इसे हर बार लिखते हैं।
- **परतदार दोहराव।** वही नियम user interface, सर्विस, और database में दिखता है क्योंकि हर परत अपने आप validate करना चाहती है।

## उदाहरण

एक online store दो स्थानों पर shipping की गणना करता है: एक बार checkout पर ग्राहक को एक quote दिखाने के लिए, और फिर billing में invoice पर एक पंक्ति रखने के लिए। billing टीम ने एक साल पहले checkout function कॉपी किया। तब से, हर पक्ष स्वतंत्र रूप से बदला।

```typescript
// checkout/shipping-quote.ts
export function quoteShippingCents(order: Order): number {
  const weightKg = order.lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
  let fee = 499 + Math.max(0, weightKg - 2) * 125;
  if (order.destination.country !== "US") fee += 1500;
  if (order.subtotalCents >= 7500) fee = 0;
  return Math.round(fee);
}

// billing/invoice-lines.ts
export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  let kg = 0;
  for (const item of invoice.items) kg += item.weightKg * item.quantity;
  let shipping = 499 + Math.max(0, Math.ceil(kg) - 2) * 125;
  if (invoice.shipTo.country !== "US") shipping += 1500;
  if (invoice.subtotalCents > 7500) shipping = 0;
  return { description: "Shipping", amountCents: Math.round(shipping) };
}
```

ध्यान से देखें और आप दो अंतर पाएँगे। billing वज़न को अगले पूर्ण kilogram तक ऊपर round करता है (`Math.ceil`), और billing shipping को केवल सख़्ती से $75 से अधिक के orders के लिए माफ़ करता है, जबकि checkout इसे ठीक $75 पर माफ़ करता है। $75.00 order वाला एक ग्राहक checkout पर मुफ़्त shipping देखता है और फिर invoice पर इसके लिए charge किया जाता है। support tickets आते हैं।

कोई भी संस्करण स्पष्ट रूप से “सही वाला” नहीं है। यह विशिष्ट है: जब तक दोहराव एक दृश्य bug पैदा करता है, पहला काम business से पूछना है कि कौन सा नियम सही है। मान लीजिए उत्तर है “वज़न ऊपर round करें, और $75 या अधिक मुफ़्त ship होता है”। सुधार उस नियम को एक बार व्यक्त करना है, उन तथ्यों पर एक शुद्ध function के रूप में जिनकी इसे ज़रूरत है, और दोनों callers से इसका उपयोग करवाना।

```typescript
// shipping/shipping-fee-policy.ts
export interface ShipmentFacts {
  totalWeightKg: number;
  destinationCountry: string;
  orderSubtotalCents: number;
}

const BASE_FEE_CENTS = 499;
const INCLUDED_WEIGHT_KG = 2;
const PER_EXTRA_KG_CENTS = 125;
const INTERNATIONAL_SURCHARGE_CENTS = 1500;
const FREE_SHIPPING_THRESHOLD_CENTS = 7500;

export function shippingFeeCents(facts: ShipmentFacts): number {
  if (facts.orderSubtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const billableKg = Math.max(0, Math.ceil(facts.totalWeightKg) - INCLUDED_WEIGHT_KG);
  const surcharge = facts.destinationCountry === "US" ? 0 : INTERNATIONAL_SURCHARGE_CENTS;
  return BASE_FEE_CENTS + billableKg * PER_EXTRA_KG_CENTS + surcharge;
}

export function totalWeightKg(lines: ReadonlyArray<{ weightKg: number; quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.weightKg * line.quantity, 0);
}
```

```typescript
// checkout/shipping-quote.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function quoteShippingCents(order: Order): number {
  return shippingFeeCents({
    totalWeightKg: totalWeightKg(order.lines),
    destinationCountry: order.destination.country,
    orderSubtotalCents: order.subtotalCents,
  });
}

// billing/invoice-lines.ts
import { shippingFeeCents, totalWeightKg } from "../shipping/shipping-fee-policy";

export function shippingInvoiceLine(invoice: Invoice): InvoiceLine {
  const amountCents = shippingFeeCents({
    totalWeightKg: totalWeightKg(invoice.items),
    destinationCountry: invoice.shipTo.country,
    orderSubtotalCents: invoice.subtotalCents,
  });
  return { description: "Shipping", amountCents };
}
```

नीति के पास अब एक नाम, एक घर, और परीक्षणों का एक set है। ध्यान दें कि साझा function एक `Order` या एक `Invoice` के बजाय सादे तथ्य लेता है। यह checkout और billing को एक दूसरे के data models से coupled होने से रोकता है; वे केवल shipping module पर निर्भर हैं। हर caller को स्विच करने से पहले, वर्तमान व्यवहार को pin करने के लिए एक या दो [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) जोड़ें, ताकि केवल वह व्यवहार बदले जिसे बदलने के लिए business ने आपसे कहा।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): बुनियादी चाल। दोहराए कथनों को एक function में खींचें और इसे हर स्थान से call करें।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): जब प्रतियाँ अन्य कोड के साथ गुँथी हैं, तो पहले दोहराई पंक्तियों को एक दूसरे के बगल में ले जाएँ ताकि उन्हें साफ़ निकाला जा सके।
- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): जब दो functions केवल एक literal मान में भिन्न हैं (`applyTenPercentDiscount` और `applyFivePercentDiscount`), उन्हें एक में मिलाएँ जो मान को एक parameter के रूप में लेता है।
- [इनलाइन कोड को फ़ंक्शन कॉल से बदलें](../इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें/): जब एक library या एक मौजूदा function पहले से वह करता है जो inline कोड करता है, तो इसे call करें।
- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) और [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/): जब भाई-बहन subclasses कोड साझा करती हैं, तो इसे superclass में ले जाएँ। [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) वह superclass बनाता है अगर कोई नहीं है।
- [एल्गोरिद्म बदलें](../एल्गोरिद्म-बदलें/): जब दो प्रतियाँ अलग तरीकों से एक ही परिणाम की गणना करती हैं, तो स्पष्ट वाले को चुनें और दूसरे को बदलें।
- [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/): जब कई स्थान एक record से वही मान व्युत्पन्न करते हैं, तो उन्हें एक बार गणना करें।

## कब उपयोग करें

कुछ दोहराव सहना एक उचित, कभी-कभी बेहतर, चुनाव है:

- **केवल दो घटनाएँ, और आप अभी निश्चित नहीं हैं कि वे एक ही अवधारणा हैं।** [तीन का नियम](../तीन-का-नियम/) तीसरी प्रति की प्रतीक्षा करने का सुझाव देता है, जब वास्तविक अमूर्तन का आकार अधिक स्पष्ट हो।
- **समानता संयोगवश है।** दो नियम जो एक जैसे दिखते हैं लेकिन अलग व्यावसायिक अवधारणाओं से संबंधित हैं अलग कारणों से बदलेंगे। एक कर राउंडिंग नियम और एक वफ़ादारी अंक राउंडिंग नियम आज तीन पंक्तियाँ साझा कर सकते हैं और कल असहमत हो सकते हैं। उन्हें मिलाना पुन: उपयोग नहीं, कपलिंग बनाता है। सैंडी मेट्ज़ का निबंध “द रॉन्ग एब्स्ट्रैक्शन” तर्क देता है कि दोहराव ग़लत अमूर्तन से कहीं सस्ता है।
- **सेवा या टीम सीमाओं के पार।** स्वतंत्र रूप से डिप्लॉय की गई सेवाओं के बीच एक लाइब्रेरी साझा करना उनके रिलीज़ चक्रों को जोड़ता है। तर्क के एक छोटे टुकड़े को दोहराना हर बदलाव के समन्वय से सस्ता हो सकता है।
- **परीक्षण।** परीक्षण कोड पुन: उपयोग पर पठनीयता को पसंद करता है। थोड़ा दोहराया सेटअप जो हर परीक्षण को अपने आप पठनीय बनाता है अक्सर एक चतुर साझा सहायक से बेहतर है।
- **उत्पन्न कोड**, जहाँ जनरेटर, आउटपुट नहीं, सत्य का स्रोत है।

## कब उपयोग न करें

दोहराव हटाएँ जब:

- प्रतियाँ एक business नियम, एक नीति, या एक गणना encode करती हैं जिसे हर जगह वही उत्तर देना होगा, जैसे कीमतें, शुल्क, कर, permissions, या पात्रता।
- एक bug पहले ही एक प्रति में ठीक किया गया है और अन्य में नहीं, या दो आउटपुट जिन्हें सहमत होना चाहिए असहमत हुए हैं।
- दोहराया कोड सुरक्षा प्रासंगिक है (input validation, authorization जाँचें, escaping)। असंगत प्रतियाँ ही वह तरीका हैं जिससे bypasses होते हैं।
- आप तीसरी प्रति तक पहुँच गए हैं, या इसे बनाने वाले हैं।
- आप वैसे भी तर्क बदल रहे हैं। पहले एकीकृत करें, फिर एक बार बदलें।
- एक feature में हर बदलाव विश्वसनीय रूप से कहीं और वही संपादन माँगता है, जो दोहराव से उगने वाला [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) smell है।

## संबंधित पैटर्न

- [कॉपी-पेस्ट प्रोग्रामिंग](../कॉपी-पेस्ट-प्रोग्रामिंग/): anti-pattern (एक काम करने की आदत) जो सबसे अधिक बार यह smell (परिणामी कोड) उत्पन्न करता है।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): इलाज के पीछे का सिद्धांत। यह ज्ञान के एक आधिकारिक प्रतिनिधित्व के बारे में है, text के कभी न दोहराने के बारे में नहीं।
- [तीन का नियम](../तीन-का-नियम/): साझा कोड कब निकालना है इसके लिए एक heuristic।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): दोहराए तर्क को बदलना कैसा लगता है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): विपरीत विफलता, जहाँ बहुत अधिक असंबंधित तर्क एक module में मिला दिया जाता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/), और [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): मुख्य refactorings जो दोहराव हटाती हैं।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): जो आप तब पाते हैं जब आप बहुत जल्दी अमूर्त करते हैं, वास्तविक दोहराव मौजूद होने से पहले।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। DRY सिद्धांत का स्रोत।
- Sandi Metz, “The Wrong Abstraction”, 2016। <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Don Roberts का rule of three, जैसा Martin Fowler द्वारा *Refactoring*, अध्याय 2 में वर्णित।
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- jscpd, कई भाषाओं के लिए एक copy and paste detector। <https://github.com/kucherenko/jscpd>
- Wikipedia, “Duplicate code”। <https://en.wikipedia.org/wiki/Duplicate_code>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
