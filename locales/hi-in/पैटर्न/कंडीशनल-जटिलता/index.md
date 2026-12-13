---
title: कंडीशनल जटिलता
slug: कंडीशनल-जटिलता
category: code-smells
kind: code-smell
summary: branching तर्क जो इतना बड़ा, nested, या उलझा हो गया है कि कोई हाथ से trace किए बिना नहीं बता सकता कि किसी दिए गए input के लिए कौन सा path चलता है।
aliases:
  - सशर्त जटिलता
  - जटिल कंडीशनल
  - कंडीशनल फैलाव
  - Conditional Complexity
  - Complex Conditional
  - Conditional Sprawl
tags:
  - refactoring
  - complexity
  - readability
  - maintainability
  - polymorphism
related:
  - कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - कंडीशनल-को-विघटित-करें
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - नल-ऑब्जेक्ट-लाएँ
  - दोहराए-गए-स्विच
  - एरो-कोड
  - कॉम्बिनेटोरियल-विस्फोट
---
# कंडीशनल जटिलता

## सारांश

Conditional Complexity उस branching तर्क की smell है जो अपने पात्र से बड़ा हो गया है। एक function जो एक `if` के साथ शुरू हुआ अब एक दर्जन ले जाता है, तीन गहरे nested, हर एक किसी विशेष मामले की रक्षा करता है जिसे किसी ने समय सीमा के दबाव में जोड़ा। Joshua Kerievsky ने *Refactoring to Patterns* में smell को नाम दिया और इसे उन refactorings के साथ जोड़ा जो भिन्नता को conditionals से बाहर और objects में ले जाती हैं: strategies, states, decorators, और null objects। सुधार शायद ही कभी “कम features” होता है; यह हर भिन्नता को अपना स्थान देना है ताकि कौन सी लागू होती है इसका निर्णय एक बार, साफ़ तौर पर लिया जाए।

## लक्षण

- एक अकेला function `if`/`else if` की एक लंबी श्रृंखला या कई cases वाला एक `switch` रखता है, और उनमें से कई cases अपने nested conditionals रखते हैं।
- boolean अभिव्यक्तियाँ `&&`, `||`, और `!` के साथ तीन या अधिक शर्तों को मिलाती हैं, और यह पता लगाने के लिए कि वे कब सच हैं आपको एक pen चाहिए।
- एक ही flag या type field एक function में कई बिंदुओं पर परखा जाता है, क्योंकि उस variant का व्यवहार चरणों के बीच बिखरा है।
- नई आवश्यकताएँ “यहाँ एक और branch जोड़ें” के रूप में आती हैं, और हर बदलाव उसी function को छूता है।
- function के परीक्षण असंख्य, दोहरावदार हैं, और फिर भी आपको अनिश्चित छोड़ते हैं कि क्या हर path कवर है।
- static विश्लेषण function के लिए उच्च [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity) (कोड के ज़रिए स्वतंत्र paths की संख्या) या उच्च cognitive complexity की रिपोर्ट करता है।
- code review टिप्पणियाँ पूछती हैं “क्या होता है जब ग्राहक एक सदस्य है *और* पार्सल ख़तरनाक है?” और लेखक को उत्तर देने के लिए कोड चलाना पड़ता है।

Conditional Complexity कई पड़ोसियों के साथ ओवरलैप करती है, और सही वाले को नाम देना सही सुधार की ओर इशारा करता है। [दोहराए गए स्विच](../दोहराए-गए-स्विच/) कई functions में दिखने वाले *उसी* switch के बारे में है; Conditional Complexity एक स्थान के बारे में है जहाँ branching स्वयं बहुत घनी है। [एरो कोड](../एरो-कोड/) गहरी nesting के दृश्य आकार का वर्णन करता है; यह Conditional Complexity का एक सामान्य लक्षण है, जो लंबी सपाट श्रृंखलाओं या उलझी boolean अभिव्यक्तियों के रूप में भी दिख सकती है। [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/) class-स्तरीय संस्करण है, जहाँ भिन्नताएँ branches के बजाय कई लगभग-दोहराए methods या classes में गुणा होती हैं। एक [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/) अक्सर वह द्वार है जिसके ज़रिए एक नई branch एक function में प्रवेश करती है। और [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) अक्सर इस smell के साथ यात्रा करता है, क्योंकि conditionals जोड़ते रहने के लिए सबसे आसान चीज़ हैं।

## यह नुकसानदेह क्यों है

**इसे पढ़ना कठिन है।** हर branch संभावित paths की संख्या को दोगुना करती है जिन्हें एक पाठक को ध्यान में रखना होता है। nesting उन्हें गुणा करती है। दस स्वतंत्र निर्णयों वाले एक function में, सिद्धांत रूप में, एक हज़ार से अधिक paths हैं, और पाठक के पास यह जानने का कोई तरीका नहीं कि लेखक ने वास्तव में किन संयोजनों पर विचार किया।

**इसे सुरक्षित रूप से बदलना कठिन है।** जब एक variant का व्यवहार कई branches में फैला है, उस variant को बदलने का मतलब हर branch को खोजना है जो इसका उल्लेख करती है। एक छोड़ें और आप एक आधा-लागू नियम ship करते हैं। एक variant जोड़ने का मतलब यह देखने के लिए पूरा function पढ़ना है कि इसे कहाँ संभाला जाना चाहिए, जो [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) का उल्लंघन करता है: आप पहले से काम करने वाले कोड को संशोधित किए बिना व्यवहार का विस्तार नहीं कर सकते।

**इसका परीक्षण करना कठिन है।** path coverage स्वतंत्र निर्णयों के साथ घातीय रूप से बढ़ता है। टीमें सामान्य paths का परीक्षण करके और उम्मीद करके प्रतिक्रिया देती हैं, और bugs उन संयोजनों में रहते हैं जिन्हें किसी ने नहीं लिखा।

**यह domain छिपाता है।** `customer.tier`, `order.region`, और `item.category` पर शर्तों की एक श्रृंखला आमतौर पर वास्तविक business अवधारणाओं को encode करती है: pricing नीतियाँ, shipping नियम, account स्थितियाँ। branches में दबी, उन अवधारणाओं के कोई नाम नहीं, कोई दस्तावेज़ीकरण नहीं, और कोई एक घर नहीं। business शब्दावली syntax में ग़ायब हो जाती है।

**यह अपने जैसे और को आकर्षित करती है।** विशेष मामलों से भरे एक function में एक विशेष मामला जोड़ने का सबसे सस्ता तरीका एक और `if` है। हर जोड़ अगले के लिए बाधा कम करता है, यही कारण है कि यह smell एक साथ दिखने के बजाय लगातार बढ़ती है।

## कारण

- **क्रमिक feature काम।** हर आवश्यकता छोटी और तत्काल है, और एक नई branch सबसे छोटा बदलाव है जो इसे संतुष्ट करता है। कोई अकेला commit ग़लत नहीं दिखता।
- **types के बजाय type codes।** `kind: "standard" | "express" | "freight"` जैसा एक string या enum field कोड को इस पर switch करने के लिए आमंत्रित करता है, और हर switch बढ़ता है जब एक नया kind आता है। [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) देखें।
- **लापता state modeling।** एक object जो एक lifecycle (draft, submitted, approved, shipped) से गुज़रता है लेकिन अपनी स्थिति एक field के रूप में संग्रहीत करता है हर जगह “if status is X and Y then” जाँचों के साथ समाप्त होता है। [स्टेट](../स्टेट/) pattern या एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) transitions को स्पष्ट बनाएगा।
- **null जाँचें।** कोड जिसे हर कदम पर एक लापता सहयोगी से बचाव करना होता है `if (x != null)` guards उगाता है जिन्हें एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) हटा देगा।
- **वैकल्पिक अलंकरण।** features जो मूल व्यवहार को केवल कभी-कभी लपेटते हैं (logging, छूट, उपहार लपेटना) [डेकोरेटर](../डेकोरेटर/) परतों के बजाय मूल तर्क के चारों ओर `if (enabled)` blocks के रूप में व्यक्त होते हैं।
- **अप्रत्यक्षता का डर।** developers कभी-कभी polymorphism से बचते हैं क्योंकि “इसका पालन करना कठिन है”, और कुछ और भी कठिन के साथ समाप्त होते हैं।

## उदाहरण

यहाँ एक online store से एक shipping quote function है। यह दो carriers और एक flat दर के साथ शुरू हुआ। दो साल बाद यह ऐसा दिखता है।

```typescript
type ShippingMethod = "standard" | "express" | "freight";
type Region = "domestic" | "eu" | "international";

interface Parcel {
  weightKg: number;
  hazardous: boolean;
  oversize: boolean;
}

interface QuoteRequest {
  method: ShippingMethod;
  region: Region;
  parcel: Parcel;
  memberTier: "none" | "silver" | "gold";
  promoCode?: string;
}

function quoteShippingCents(req: QuoteRequest): number {
  let cost = 0;
  if (req.method === "standard") {
    if (req.parcel.hazardous) {
      throw new Error("Standard shipping cannot carry hazardous goods");
    }
    if (req.region === "domestic") {
      cost = req.parcel.weightKg <= 2 ? 499 : 499 + Math.ceil(req.parcel.weightKg - 2) * 150;
    } else if (req.region === "eu") {
      cost = 1299 + Math.ceil(req.parcel.weightKg) * 200;
    } else {
      cost = 2499 + Math.ceil(req.parcel.weightKg) * 350;
    }
    if (req.memberTier === "gold" || (req.memberTier === "silver" && req.region === "domestic")) {
      cost = 0;
    }
  } else if (req.method === "express") {
    if (req.parcel.hazardous && req.region !== "domestic") {
      throw new Error("Express hazardous shipping is domestic only");
    }
    cost = req.region === "domestic" ? 1499 : req.region === "eu" ? 2999 : 5999;
    cost += Math.ceil(req.parcel.weightKg) * (req.region === "international" ? 500 : 250);
    if (req.parcel.hazardous) cost += 2000;
    if (req.memberTier === "gold") cost = Math.round(cost * 0.5);
  } else {
    if (req.parcel.weightKg < 30) {
      throw new Error("Freight requires at least 30 kg");
    }
    cost = 9999 + Math.ceil(req.parcel.weightKg) * 80;
    if (req.parcel.hazardous) cost += 5000;
  }
  if (req.parcel.oversize && req.method !== "freight") {
    cost += 1500;
  }
  if (req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic") {
    cost = 0;
  }
  return cost;
}
```

यहाँ हर पंक्ति एक उचित business नियम है। साथ में वे एक function बनाती हैं जहाँ gold-सदस्य छूट, ख़तरनाक अधिभार, और oversize शुल्क हर एक दो या तीन स्थानों पर तय होते हैं, और जहाँ अंतिम `if` blocks का क्रम उन तरीकों से मायने रखता है जिन्हें किसी ने नहीं लिखा। (क्या `FREESHIP` oversize शुल्क रद्द करता है? यहाँ करता है, क्रम के संयोग से।) एक चौथा method जोड़ना, मान लें same-day courier, का मतलब यह सब पढ़ना है।

refactored संस्करण हर shipping method को अपनी [स्ट्रैटेजी](../स्ट्रैटेजी/) देता है और cross-cutting समायोजनों को छोटे, नामित नियमों की एक क्रमित सूची के रूप में व्यक्त करता है।

```typescript
class ShippingNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShippingNotAvailableError";
  }
}

interface ShippingRate {
  readonly method: ShippingMethod;
  /** Throws ShippingNotAvailableError when the method cannot carry this parcel. */
  baseCents(region: Region, parcel: Parcel): number;
}

const perKg = (weightKg: number, cents: number): number => Math.ceil(weightKg) * cents;

const standardRate: ShippingRate = {
  method: "standard",
  baseCents(region, parcel) {
    if (parcel.hazardous) {
      throw new ShippingNotAvailableError("Standard shipping cannot carry hazardous goods");
    }
    switch (region) {
      case "domestic":
        return 499 + perKg(Math.max(0, parcel.weightKg - 2), 150);
      case "eu":
        return 1299 + perKg(parcel.weightKg, 200);
      case "international":
        return 2499 + perKg(parcel.weightKg, 350);
    }
  },
};

const expressRate: ShippingRate = {
  method: "express",
  baseCents(region, parcel) {
    if (parcel.hazardous && region !== "domestic") {
      throw new ShippingNotAvailableError("Express hazardous shipping is domestic only");
    }
    const base = { domestic: 1499, eu: 2999, international: 5999 }[region];
    const perKgCents = region === "international" ? 500 : 250;
    return base + perKg(parcel.weightKg, perKgCents) + (parcel.hazardous ? 2000 : 0);
  },
};

const freightRate: ShippingRate = {
  method: "freight",
  baseCents(_region, parcel) {
    if (parcel.weightKg < 30) {
      throw new ShippingNotAvailableError("Freight requires at least 30 kg");
    }
    return 9999 + perKg(parcel.weightKg, 80) + (parcel.hazardous ? 5000 : 0);
  },
};

const rates: Record<ShippingMethod, ShippingRate> = {
  standard: standardRate,
  express: expressRate,
  freight: freightRate,
};

/** An adjustment sees the request and the running total, and returns the new total. */
interface Adjustment {
  readonly name: string;
  apply(req: QuoteRequest, cents: number): number;
}

const adjustments: readonly Adjustment[] = [
  {
    name: "member benefit",
    apply: (req, cents) => {
      if (req.method === "standard" && req.memberTier === "gold") return 0;
      if (req.method === "standard" && req.memberTier === "silver" && req.region === "domestic") return 0;
      if (req.method === "express" && req.memberTier === "gold") return Math.round(cents * 0.5);
      return cents;
    },
  },
  {
    name: "oversize surcharge",
    apply: (req, cents) => (req.parcel.oversize && req.method !== "freight" ? cents + 1500 : cents),
  },
  {
    name: "FREESHIP promotion",
    apply: (req, cents) =>
      req.promoCode === "FREESHIP" && req.method === "standard" && req.region === "domestic" ? 0 : cents,
  },
];

export function quoteShippingCents(req: QuoteRequest): number {
  const base = rates[req.method].baseCents(req.region, req.parcel);
  return adjustments.reduce((cents, adjustment) => adjustment.apply(req, cents), base);
}
```

और caller आकार में अपरिवर्तित है:

```typescript
const quote = quoteShippingCents({
  method: "express",
  region: "domestic",
  parcel: { weightKg: 3.2, hazardous: false, oversize: true },
  memberTier: "gold",
});
console.log(`Express quote: ${(quote / 100).toFixed(2)}`); // (1499 + 1000) * 0.5 + 1500 = 2750 cents
```

कोड को इधर-उधर ले जाने से परे कुछ चीज़ें बदलीं। हर method की pricing अब एक object में रहती है जिसे आप अलग से पढ़ सकते हैं और मुट्ठी भर cases के साथ परीक्षण कर सकते हैं। `standardRate` के अंदर `region` पर `switch` एक union type पर संपूर्ण है, इसलिए TypeScript का strict mode एक लापता return चिह्नित करता है अगर कोई एक नया region जोड़ता है। क्रम का प्रश्न जो पहले अंतर्निहित था अब स्पष्ट है: समायोजन सूची क्रम में चलते हैं, सूची के नाम हैं, और एक समीक्षक देख सकता है कि सदस्य लाभ oversize शुल्क से पहले आते हैं और promotion अंत में आता है, ठीक जैसे पुराने function ने व्यवहार किया। क्योंकि यह एक refactoring है, यह उस व्यवहार को संरक्षित करता है; अगर business तय करता है कि gold सदस्यों को भी oversize शुल्क नहीं देना चाहिए, तो यह अब पुरातत्व project के बजाय एक-पंक्ति पुनर्क्रम है। same-day courier जैसा एक नया method एक नया `ShippingRate` और `rates` में एक प्रविष्टि है; `Record<ShippingMethod, ShippingRate>` type तब तक compile करने से इनकार करता है जब तक आप इसे नहीं जोड़ते।

ध्यान दें कि क्या *नहीं* हुआ: अभी भी conditionals हैं। लक्ष्य कभी शून्य `if` कथन नहीं था। यह हर निर्णय को एक घर और एक नाम देना था, और हर शेष conditional को एक नज़र में पढ़ने के लिए पर्याप्त छोटा रखना था।

## मददगार रीफ़ैक्टरिंग

सबसे सस्ती refactoring से शुरू करें जो कोड को स्पष्ट करती है, और patterns तक केवल तभी पहुँचें जब भिन्नता वास्तविक और आवर्ती हो।

- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): शर्त और हर branch को अच्छी तरह नामित functions में निकालें। एक घनी boolean अभिव्यक्ति के लिए अक्सर अपने आप पर्याप्त, और किसी भी बड़ी चीज़ से पहले एक अच्छा पहला कदम।
- [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/): एक ही परिणाम की ओर ले जाने वाली कई जाँचों को एक नामित शर्त में मिलाएँ।
- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): असामान्य मामलों को पहले संभालें और जल्दी return करें, [एरो कोड](../एरो-कोड/) को सपाट करते हुए ताकि मुख्य path सीधे नीचे पढ़े।
- [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/): Kerievsky का मुख्य उपाय जब branches एक algorithm के variants में से चुनती हैं, जैसे shipping उदाहरण में।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): Fowler का संस्करण, जहाँ भिन्नता उस object के type से संबंधित है जो आपके पास पहले से है। इसे [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) के साथ जोड़ें जब type वर्तमान में एक string या enum है।
- [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/): “यहाँ कुछ नहीं” मामले को कुछ-न-करने वाले व्यवहार वाला एक object देकर बार-बार की null जाँचें हटाएँ।
- lifecycle-संचालित branching को [स्टेट](../स्टेट/) pattern या एक स्पष्ट [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) के साथ model करें। Kerievsky इसे “Replace State-Altering Conditionals with State” कहते हैं।
- वैकल्पिक ऐड-ऑन व्यवहार को [डेकोरेटर](../डेकोरेटर/) के साथ लपेटें, जिसे Kerievsky “Move Embellishment to Decorator” के रूप में वर्णित करते हैं।
- जब business उपयोगकर्ता नियमों के स्वामी हैं और वे अक्सर बदलते हैं, तो composable predicates के लिए एक [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/), या data के रूप में रखे एक [रूल्स इंजन](../रूल्स-इंजन/) या एक [decision table](https://en.wikipedia.org/wiki/Decision_table) पर विचार करें।

## कब उपयोग करें

इन स्थितियों में smell को सहन करना एक उचित विकल्प है:

- कंडीशनल लंबा है लेकिन सपाट है और एक इनपुट को एक आउटपुट से मैप करता है, जैसे एक एरर कोड से एक संदेश तक एक `switch`। एक लुकअप टेबल या सादा `switch` एक क्लास पदानुक्रम से स्पष्ट है।
- ब्रांचिंग एक अकेले, अच्छी तरह परीक्षित फ़ंक्शन में रहती है जो शायद ही कभी बदलता है। स्थिर कोड को पैटर्न में रीफ़ैक्टर करना कम लाभ देता है और रिग्रेशन का जोखिम उठाता है।
- कोड एक सिस्टम सीमा पर बैठता है (एक अनुरोध पार्स करना, एक सीएलआई कमांड डिस्पैच करना, एक डेटाबेस पंक्ति मैप करना) जहाँ एक केंद्रीय स्विच निर्णय लेने का ईमानदार स्थान है। एक फ़ैक्टरी जो एक स्ट्रैटेजी चुनती है स्वयं एक कंडीशनल है, और यह ठीक है।
- आप प्रोटोटाइप बना रहे हैं और भिन्नताएँ अभी ज्ञात नहीं हैं। अमूर्तन प्रस्तुत करने से पहले तीसरे या चौथे वेरिएंट के बदलाव की वास्तविक धुरी दिखाने तक प्रतीक्षा करें; समय से पहले की स्ट्रैटेजी [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) बन जाती हैं।
- प्रदर्शन-महत्वपूर्ण आंतरिक लूप जहाँ डायनेमिक डिस्पैच से मापा गया ओवरहेड मायने रखता है। यह लोगों की धारणा से दुर्लभ है, इसलिए पहले मापें।

## कब उपयोग न करें

इन स्थितियों में smell को ठीक किया जाना चाहिए, सहन नहीं:

- एक ही function अधिकांश releases में बदलता है, और हर बदलाव एक branch जोड़ता है। यह सबसे स्पष्ट संकेत है कि भिन्नता अपने घर की हक़दार है।
- शर्तों के संयोजनों में bugs दिखते रहते हैं, या समीक्षक कोड चलाए बिना “X और Y होने पर क्या होता है?” का उत्तर नहीं दे सकते।
- एक ही type code या status field function के भीतर कई स्थानों पर, या functions में परखा जाता है (जिस बिंदु पर आपके पास [दोहराए गए स्विच](../दोहराए-गए-स्विच/) भी है)।
- conditional एक object के lifecycle को encode करता है और अवैध transitions संभव हैं। स्थितियों को स्पष्ट रूप से model करें, आदर्श रूप से ताकि [अवैध स्थितियाँ अप्रदर्शनीय हों](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/)।
- परीक्षणों को एक अकेली branch तक पहुँचने के लिए बड़े, दोहरावदार setup की आवश्यकता है, इसलिए coverage कम है और कम हो रहा है।
- अलग टीमें या business स्वामी अलग branches के लिए ज़िम्मेदार हैं, इसलिए function एक merge-conflict hot spot बन गया है।

## संबंधित पैटर्न

- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): functions में दोहराया गया वही conditional; Conditional Complexity एक स्थान में एक घना conditional है।
- [एरो कोड](../एरो-कोड/): गहरी-nesting आकार जो Conditional Complexity अक्सर लेती है; guard clauses आकार ठीक करते हैं।
- [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/): कई branches के बजाय कई methods या classes में गुणा भिन्नताएँ।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): आमतौर पर साथ होता है, क्योंकि branches जोड़ने के लिए सबसे आसान चीज़ हैं।
- [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/): एक boolean parameter जो callee के अंदर एक branch को मजबूर करता है, अक्सर जटिलता कैसे शुरू होती है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक algorithm चुनने वाले एक जटिल conditional से सबसे अधिक निकाला जाने वाला pattern।
- [स्टेट](../स्टेट/): निकालने का pattern जब branches एक object के lifecycle पर निर्भर करती हैं।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): वह सिद्धांत जिसका जटिल conditionals आमतौर पर उल्लंघन करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Conditional Complexity smell को नाम देता है और Replace Conditional Logic with Strategy, Move Embellishment to Decorator, Replace State-Altering Conditionals with State, और Introduce Null Object को सूचीबद्ध करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। सशर्त तर्क को सरल बनाने पर अध्याय Decompose Conditional, guard clauses, और Replace Conditional with Polymorphism को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Conditional with Polymorphism”, Refactoring catalog। <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, “FlagArgument”, martinfowler.com, 2011। <https://martinfowler.com/bliki/FlagArgument.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy, State, और Decorator patterns।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। conditional-भारी smells और उनके इलाजों पर अभ्यास।
- Thomas J. McCabe, “A Complexity Measure”, *IEEE Transactions on Software Engineering*, SE-2(4), 1976। cyclomatic complexity का मूल। <https://doi.org/10.1109/TSE.1976.233837>
- G. Ann Campbell, “Cognitive Complexity: A new way of measuring understandability”, SonarSource white paper, 2018। एक metric जो nesting को cyclomatic complexity से अधिक भारी दंडित करता है।
- TypeScript Handbook, “Narrowing”, `never` के साथ संपूर्णता जाँच सहित। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
