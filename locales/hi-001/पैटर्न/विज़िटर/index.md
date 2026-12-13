---
title: विज़िटर
slug: विज़िटर
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट संरचना के एलिमेंट पर एक ऑपरेशन को एक अलग ऑब्जेक्ट के रूप में दर्शाएँ, ताकि आप एलिमेंट क्लासों को बदले बिना नए ऑपरेशन जोड़ सकें।
aliases:
  - विज़िटर
  - Visitor
tags:
  - gof
  - behavioral
  - double-dispatch
  - syntax-trees
related:
  - डबल-डिस्पैच
  - कंपोज़िट
  - इंटरप्रेटर
  - इटरेटर
  - बीजगणितीय-डेटा-टाइप
  - ओपन-क्लोज़्ड-सिद्धांत
  - स्ट्रैटेजी
---
# विज़िटर

## सारांश

विज़िटर एक ऐसे ऑपरेशन को लेता है जो अन्यथा किसी संरचना की हर क्लास में एक मेथड के रूप में फैला होता (मूल्यांकन, प्रिंट, सत्यापन) और उसे एक अकेले विज़िटर ऑब्जेक्ट में इकट्ठा करता है जिसमें हर एलिमेंट टाइप के लिए एक मेथड होता है। हर एलिमेंट में एक अकेला `accept(visitor)` मेथड होता है जो सही विज़िटर मेथड को वापस कॉल करता है, एक तकनीक जिसे [डबल डिस्पैच](https://en.wikipedia.org/wiki/Double_dispatch) कहा जाता है। फिर आप एलिमेंट क्लासों को छुए बिना नए विज़िटर लिखकर नए ऑपरेशन जोड़ सकते हैं।

## उद्देश्य

किसी ऑब्जेक्ट संरचना के एलिमेंट पर किए जाने वाले एक ऑपरेशन को दर्शाना। विज़िटर आपको उन एलिमेंट की क्लासों को बदले बिना एक नया ऑपरेशन परिभाषित करने देता है जिन पर वह काम करता है। यह [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक के शब्द हैं, और यह सौदे के बारे में सटीक है: नए ऑपरेशन सस्ते हैं, नए एलिमेंट टाइप नहीं।

## समस्या

एक प्रमोशन इंजन मार्केटर्स को छूट के लिए पात्रता नियम बनाने देता है: “गोल्ड ग्राहक जो या तो KETTLE-01 केतली ख़रीदें या कम से कम $100 ख़र्च करें, जब तक कार्ट में गिफ़्ट कार्ड न हो”। नियम कुछ नोड टाइप से बने ट्री हैं: न्यूनतम सबटोटल, SKU शामिल है, ग्राहक टियर, और कॉम्बिनेटर all-of, any-of और not। मार्केटर उन्हें एक एडमिन स्क्रीन में बनाते हैं, और ट्री JSON के रूप में संग्रहीत होते हैं।

पहला ऑपरेशन मूल्यांकन था: क्या यह कार्ट योग्य है? इसलिए हर नोड क्लास को एक `evaluate(cart)` मेथड मिला। फिर एडमिन स्क्रीन को एक पठनीय विवरण चाहिए था, इसलिए हर क्लास को `describe()` मिला। फिर कैश टीम को यह जानना था कि कोई नियम किन SKU का उल्लेख करता है, ताकि स्टोरफ़्रंट उन प्रोडक्ट के बदलने पर प्रमोशन अमान्य कर सके: हर क्लास को `referencedSkus()` मिला। फिर प्राइसिंग टीम चेकआउट पर चलाने के लिए बहुत महँगे नियमों को अस्वीकार करने के लिए एक लागत अनुमान चाहती थी। फिर अनुपालन टीम संरक्षित श्रेणियों को लक्षित करने वाले नियमों के लिए एक जाँच चाहती थी।

हर नई आवश्यकता सभी छह नोड क्लासों को संपादित करती है। नोड क्लासें, जिन्हें एक छोटी, स्थिर शब्दावली होना चाहिए, अब फ़ॉर्मेटिंग सहायक, कैश कुंजियाँ और अनुपालन सूचियाँ इम्पोर्ट करती हैं। “एक नियम का वर्णन करें” का कोड छह फ़ाइलों में फैला है, इसलिए उसकी समीक्षा का मतलब है उन सभी को खोलना। और हर टीम को अपनी सुविधा के लिए उन्हीं कोर फ़ाइलों को बदलना पड़ता है, इसलिए वे लगातार टकराती हैं।

नोड टाइप शायद ही बदलते हैं। ऑपरेशन आते रहते हैं। आप हर ऑपरेशन को एक जगह चाहते हैं।

## संदर्भ और प्रभावी कारक

- **संरचना स्थिर है।** एलिमेंट टाइप का सेट (यहाँ, नियम नोड टाइप) शायद ही बदलता है, और एक जोड़ना एक सोची-समझी, समीक्षित घटना है।
- **ऑपरेशन गुणा होते हैं।** संरचना के नए विश्लेषण, रूपांतरण और रेंडरिंग नियमित रूप से आते हैं, अक्सर अलग-अलग टीमों से।
- **हर ऑपरेशन को टाइप-विशिष्ट लॉजिक चाहिए।** किसी all-of नोड का वर्णन करना एक SKU जाँच का वर्णन करने से अलग है, इसलिए आप एक सामान्य मेथड नहीं लिख सकते।
- **ऑपरेशन सुसंगत होने चाहिए।** “describe” का सारा लॉजिक एक साथ होना चाहिए, उसके द्वारा जमा की गई किसी भी स्टेट के साथ।
- **एलिमेंट क्लासों को केंद्रित रहना चाहिए।** उन्हें डोमेन को मॉडल करना चाहिए, उन पर चलना चाहने वाले हर सरोकार की मेज़बानी नहीं।
- **सिंगल डिस्पैच काफ़ी नहीं है।** अधिकांश ऑब्जेक्ट-ओरिएंटेड भाषाएँ केवल एक ऑब्जेक्ट के टाइप से मेथड चुनती हैं; आपको चुनाव ऑपरेशन और एलिमेंट टाइप दोनों पर निर्भर चाहिए।

## समाधान

हर कंक्रीट एलिमेंट टाइप के लिए एक मेथड वाला एक विज़िटर इंटरफ़ेस घोषित करें, जैसे `visitMinSubtotal` और `visitAllOf`। हर एलिमेंट को एक मेथड `accept(visitor)` दें जो उसके अपने टाइप के लिए विज़िटर मेथड को कॉल करे, स्वयं को पास करते हुए। हर ऑपरेशन को एक क्लास के रूप में लिखें जो विज़िटर इंटरफ़ेस लागू करे। कोई ऑपरेशन चलाने के लिए, `element.accept(operation)` कॉल करें।

प्रतिभागी हैं:

- **विज़िटर**: हर कंक्रीट एलिमेंट टाइप के लिए एक `visitX` मेथड वाला इंटरफ़ेस। इसे परिणाम टाइप में जेनेरिक बनाना, `RuleVisitor<R>`, हर ऑपरेशन को अपनी तरह की वैल्यू लौटाने देता है।
- **कंक्रीट विज़िटर**: ऑपरेशन, जैसे `Evaluate`, `Describe` और `ReferencedSkus`। हर एक अपनी स्टेट रखता है, जैसे मूल्यांकित किया जा रहा कार्ट।
- **एलिमेंट**: `accept(visitor)` वाला इंटरफ़ेस।
- **कंक्रीट एलिमेंट**: नोड क्लासें। हर `accept` एक पंक्ति का है और कभी नहीं बदलता।
- **ऑब्जेक्ट संरचना**: एलिमेंट का कलेक्शन या ट्री, अक्सर एक [कंपोज़िट](../कंपोज़िट/)। यहाँ, कंपोज़िट नोड चाइल्ड रखते हैं, और विज़िटर उनमें रिकर्स करते हैं।

दो कॉल (`rule.accept(visitor)` फिर `visitor.visitAllOf(rule)`) ही डबल डिस्पैच हैं। पहली एलिमेंट के टाइप पर चुनती है, दूसरी विज़िटर के टाइप पर, इसलिए चलने वाला मेथड दोनों पर निर्भर करता है।

## संरचना

```mermaid
classDiagram
    class Rule {
        <<interface>>
        +accept(visitor) R
    }
    class RuleVisitor~R~ {
        <<interface>>
        +visitMinSubtotal(rule) R
        +visitContainsSku(rule) R
        +visitCustomerTier(rule) R
        +visitAllOf(rule) R
        +visitAnyOf(rule) R
        +visitNot(rule) R
    }
    class MinSubtotal
    class ContainsSku
    class AllOf {
        +rules: Rule[]
    }
    class Evaluate
    class Describe
    class ReferencedSkus
    Rule <|.. MinSubtotal
    Rule <|.. ContainsSku
    Rule <|.. AllOf
    AllOf o--> Rule : children
    RuleVisitor <|.. Evaluate
    RuleVisitor <|.. Describe
    RuleVisitor <|.. ReferencedSkus
    Rule ..> RuleVisitor : accept calls
```

डायग्राम जगह के लिए `CustomerTierIs`, `AnyOf` और `Not` को छोड़ देता है; वे उसी आकार का पालन करते हैं। एलिमेंट केवल विज़िटर इंटरफ़ेस पर निर्भर हैं। हर कंक्रीट विज़िटर हर `visit` मेथड लागू करता है। एक नया ऑपरेशन जोड़ने का मतलब है दाईं ओर एक बॉक्स जोड़ना; एक नया एलिमेंट टाइप जोड़ने का मतलब है `RuleVisitor` में और इसलिए दाईं ओर के हर विज़िटर में एक मेथड जोड़ना।

## उदाहरण

एलिमेंट क्लासें छोटी हैं। उनका एकमात्र व्यवहार `accept` है।

```typescript
type Tier = "standard" | "gold" | "platinum";

interface RuleVisitor<R> {
  visitMinSubtotal(rule: MinSubtotal): R;
  visitContainsSku(rule: ContainsSku): R;
  visitCustomerTier(rule: CustomerTierIs): R;
  visitAllOf(rule: AllOf): R;
  visitAnyOf(rule: AnyOf): R;
  visitNot(rule: Not): R;
}

interface Rule {
  accept<R>(visitor: RuleVisitor<R>): R;
}

class MinSubtotal implements Rule {
  constructor(readonly cents: number) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitMinSubtotal(this); }
}

class ContainsSku implements Rule {
  constructor(readonly sku: string) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitContainsSku(this); }
}

class CustomerTierIs implements Rule {
  constructor(readonly tier: Tier) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitCustomerTier(this); }
}

class AllOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAllOf(this); }
}

class AnyOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAnyOf(this); }
}

class Not implements Rule {
  constructor(readonly rule: Rule) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitNot(this); }
}
```

हर ऑपरेशन एक क्लास है, अपने सारे लॉजिक के साथ एक जगह:

```typescript
interface CartSnapshot {
  subtotalCents: number;
  skus: ReadonlySet<string>;
  customerTier: Tier;
}

class Evaluate implements RuleVisitor<boolean> {
  constructor(private readonly cart: CartSnapshot) {}
  visitMinSubtotal(r: MinSubtotal): boolean { return this.cart.subtotalCents >= r.cents; }
  visitContainsSku(r: ContainsSku): boolean { return this.cart.skus.has(r.sku); }
  visitCustomerTier(r: CustomerTierIs): boolean { return this.cart.customerTier === r.tier; }
  visitAllOf(r: AllOf): boolean { return r.rules.every((child) => child.accept(this)); }
  visitAnyOf(r: AnyOf): boolean { return r.rules.some((child) => child.accept(this)); }
  visitNot(r: Not): boolean { return !r.rule.accept(this); }
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

class Describe implements RuleVisitor<string> {
  visitMinSubtotal(r: MinSubtotal): string { return `subtotal is at least ${dollars(r.cents)}`; }
  visitContainsSku(r: ContainsSku): string { return `cart contains ${r.sku}`; }
  visitCustomerTier(r: CustomerTierIs): string { return `customer is ${r.tier}`; }
  visitAllOf(r: AllOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" and ")})`; }
  visitAnyOf(r: AnyOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" or ")})`; }
  visitNot(r: Not): string { return `not ${r.rule.accept(this)}`; }
}

class ReferencedSkus implements RuleVisitor<string[]> {
  visitMinSubtotal(): string[] { return []; }
  visitContainsSku(r: ContainsSku): string[] { return [r.sku]; }
  visitCustomerTier(): string[] { return []; }
  visitAllOf(r: AllOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitAnyOf(r: AnyOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitNot(r: Not): string[] { return r.rule.accept(this); }
}
```

उनका उपयोग हर ऑपरेशन के लिए एक जैसा दिखता है:

```typescript
const goldKettlePromo: Rule = new AllOf([
  new CustomerTierIs("gold"),
  new AnyOf([new ContainsSku("KETTLE-01"), new MinSubtotal(10_000)]),
  new Not(new ContainsSku("GIFT-CARD")),
]);

const cart: CartSnapshot = {
  subtotalCents: 6_499,
  skus: new Set(["KETTLE-01", "MUG-02"]),
  customerTier: "gold",
};

console.log(goldKettlePromo.accept(new Evaluate(cart)));   // true
console.log(goldKettlePromo.accept(new Describe()));
// (customer is gold and (cart contains KETTLE-01 or subtotal is at least $100.00) and not cart contains GIFT-CARD)
console.log(goldKettlePromo.accept(new ReferencedSkus())); // ["KETTLE-01", "GIFT-CARD"]
```

जब अगली तिमाही अनुपालन टीम अपनी जाँच माँगेगी, तो वह एक नई क्लास लिखेगी जो `RuleVisitor<string[]>` लागू करे और उल्लंघन लौटाए। कोई नोड क्लास नहीं बदलती। और जब कोई सातवाँ नोड टाइप जोड़ता है, तो कंपाइलर हर उस विज़िटर को सूचीबद्ध करता है जिसमें नया मेथड नहीं है, जो ठीक उन ऑपरेशन की सूची है जिन पर निर्णय लेना है।

TypeScript में आपको अक्सर एक [टैग्ड यूनियन](https://en.wikipedia.org/wiki/Tagged_union) और एक संपूर्ण `switch` से कम कोड के साथ वही लाभ मिलते हैं, क्योंकि भाषा सीधे `kind` फ़ील्ड पर डिस्पैच कर सकती है:

```typescript
type RuleNode =
  | { kind: "minSubtotal"; cents: number }
  | { kind: "containsSku"; sku: string }
  | { kind: "allOf"; rules: RuleNode[] }
  | { kind: "not"; rule: RuleNode };

function referencedSkus(node: RuleNode): string[] {
  switch (node.kind) {
    case "minSubtotal": return [];
    case "containsSku": return [node.sku];
    case "allOf": return node.rules.flatMap(referencedSkus);
    case "not": return referencedSkus(node.rule);
    default: {
      const unhandled: never = node; // compile error if a kind is missing
      throw new Error(`unknown rule ${JSON.stringify(unhandled)}`);
    }
  }
}
```

यह उसी समस्या का फ़ंक्शनल जवाब है, [पैटर्न मैचिंग](https://en.wikipedia.org/wiki/Pattern_matching) वाला एक [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/)। यह सीधे उस JSON पर भी मैप होता है जिसे एडमिन स्क्रीन संग्रहीत करती है। अपने स्वामित्व वाले डेटा के लिए इसे प्राथमिकता दें; क्लास-आधारित विज़िटर तब रखें जब एलिमेंट का अपना व्यवहार या इनवेरिएंट हो, या जब आप किसी ऐसी लाइब्रेरी को विस्तारित कर रहे हों जो पहले से एक विज़िटर इंटरफ़ेस उजागर करती है।

## कब उपयोग करें

- किसी संरचना के एलिमेंट टाइप स्थिर हैं, लेकिन आप उन पर ऑपरेशन जोड़ते रहते हैं।
- कई अलग, असंबंधित ऑपरेशन को हर एलिमेंट के लिए टाइप-विशिष्ट लॉजिक चाहिए, और आप एलिमेंट क्लासों को उनसे भरना नहीं चाहते।
- आप [एब्स्ट्रैक्ट सिंटैक्स ट्री](https://en.wikipedia.org/wiki/Abstract_syntax_tree) के साथ काम कर रहे हैं: कंपाइलर, लिंटर, कोड फ़ॉर्मेटर, क्वेरी बिल्डर और रूल इंजन।
- ऑपरेशन को एक ट्रैवर्सल के दौरान स्टेट जमा करनी है (एक सिंबल टेबल, एक चलती लागत, उल्लंघनों की एक सूची), जो स्वाभाविक रूप से एक विज़िटर के फ़ील्ड में फ़िट होती है।
- अलग-अलग टीमें अलग-अलग ऑपरेशन की मालिक हैं और उन्हें साझा एलिमेंट क्लासें संपादित करने की ज़रूरत नहीं होनी चाहिए।
- आपकी भाषा में टाइप पर पैटर्न मैचिंग नहीं है और आप चाहते हैं कि कंपाइलर हर उस ऑपरेशन को चिह्नित करे जो किसी नए एलिमेंट टाइप को छोड़ देता है।

## कब उपयोग न करें

- एलिमेंट टाइप अक्सर बदलते हैं। हर नया टाइप विज़िटर इंटरफ़ेस और हर विज़िटर में बदलाव के लिए मजबूर करता है, जो उसका उलटा है जिसके लिए पैटर्न अनुकूलित है।
- केवल एक या दो ऑपरेशन हैं। एलिमेंट पर मेथड, या सादा पॉलीमॉर्फ़िज़्म, अधिक सरल हैं।
- आपकी भाषा में डिस्क्रिमिनेटेड यूनियन और संपूर्ण पैटर्न मैचिंग है (TypeScript, Rust, Kotlin, Scala, F#, आधुनिक Java और C#)। ऊपर का यूनियन-और-switch रूप कम औपचारिकता के साथ वही सुरक्षा देता है।
- ऑपरेशन को एलिमेंट के आंतरिक हिस्सों तक निजी पहुँच चाहिए। विज़िटर सार्वजनिक सदस्यों के ज़रिए काम करते हैं, इसलिए आपको एनकैप्सुलेशन कमज़ोर करना पड़ेगा।
- आपको बस एक संरचना पर चलना है और हर एलिमेंट पर एक ही काम करना है। वह एक [इटरेटर](../इटरेटर/) या एक सरल रिकर्सिव फ़ंक्शन है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एलिमेंट क्लासों को छुए बिना नए ऑपरेशन जोड़े जाते हैं | नए एलिमेंट टाइप के लिए हर विज़िटर बदलना पड़ता है |
| हर ऑपरेशन का लॉजिक और स्टेट एक क्लास में साथ रहते हैं | एलिमेंट क्लासों को विज़िटर के काम करने लायक पर्याप्त सार्वजनिक स्टेट उजागर करनी होती है |
| एलिमेंट क्लासें छोटी और डोमेन पर केंद्रित रहती हैं | `accept` के ज़रिए दो-चरणीय डिस्पैच अप्रत्यक्ष है और नए लोगों को भ्रमित करता है |
| कंपाइलर उन विज़िटर को चिह्नित करता है जो कोई एलिमेंट टाइप छोड़ते हैं | बॉयलरप्लेट: हर एलिमेंट के लिए एक `accept` और हर विज़िटर में हर एलिमेंट के लिए एक मेथड |
| ऐसे क्लास पदानुक्रमों में काम करता है जो कोई उपयोगी बेस क्लास साझा नहीं करते | जब हर विज़िटर अपने ढंग से रिकर्स करता है तो ट्रैवर्सल क्रम का असंगत होना आसान है |

केंद्रीय तनाव [एक्सप्रेशन समस्या](https://en.wikipedia.org/wiki/Expression_problem) है: आप नए टाइप जोड़ना आसान बना सकते हैं या नए ऑपरेशन जोड़ना आसान, लेकिन साधारण डिज़ाइन दोनों को आसान नहीं बनाते। पारंपरिक ऑब्जेक्ट-ओरिएंटेड कोड (हर क्लास पर हर ऑपरेशन के लिए एक मेथड) नए टाइप को सस्ता और नए ऑपरेशन को महँगा बनाता है। विज़िटर इसे उलट देता है। इसे तब चुनें जब आपकी संरचना स्थिर हो और आपके ऑपरेशन नहीं, और ईमानदार रहें कि दोनों में से वास्तव में क्या बदल रहा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तय करें कि ट्रैवर्स कौन करता है।** विज़िटर के भीतर रिकर्स करना (जैसा ऊपर है) हर ऑपरेशन को क्रम और शॉर्ट-सर्किटिंग पर नियंत्रण देता है। एक अलग वॉकर जो हर नोड पर विज़िटर को कॉल करे, दोहराया गया रिकर्शन कोड हटाता है लेकिन जल्दी बाहर निकलना कठिन बनाता है। कंपाइलर अक्सर दोनों देते हैं।
- **बदलने के बजाय वैल्यू लौटाएँ।** एक जेनेरिक `RuleVisitor<R>` विज़िटर को परिणाम लौटाने देता है, जो एक साझा फ़ील्ड में लिखने वाले विज़िटर से बेहतर जुड़ता है। एक्युमुलेटर फ़ील्ड का उपयोग केवल तब करें जब परिणाम स्वाभाविक रूप से जमा होता हो, जैसे एक सिंबल टेबल।
- **एक डिफ़ॉल्ट बेस विज़िटर दें।** एक बेस क्लास जिसके मेथड चाइल्ड में रिकर्स करें और एक तटस्थ वैल्यू लौटाएँ, हर कंक्रीट विज़िटर को केवल उन नोड को ओवरराइड करने देती है जिनकी उसे परवाह है। Babel और ESLint विज़िटर इसी तरह काम करते हैं, नोड टाइप से कुंजीबद्ध।
- **मेथड का नाम टाइप से रखें।** `visit` को ओवरलोड करने के बजाय `visitAllOf` का उपयोग करें; TypeScript में रन-टाइम ओवरलोडिंग नहीं है, और अलग नाम डिस्पैच को स्पष्ट बनाते हैं।
- **खुले पदानुक्रमों के लिए Acyclic Visitor पर विचार करें।** Robert C. Martin का रूप अकेले विज़िटर इंटरफ़ेस को हर एलिमेंट टाइप के लिए एक छोटे इंटरफ़ेस और एक रन-टाइम जाँच से बदल देता है, ताकि नए एलिमेंट टाइप हर विज़िटर में बदलाव के लिए मजबूर न करें। आप उस लचीलेपन के बदले कंपाइल-समय की पूर्णता छोड़ते हैं।
- **रूपांतरित करने वाले विज़िटर से अपरिवर्तनीय ट्री फिर से बनाएँ।** नए नोड लौटाने वाला एक विज़िटर (`RuleVisitor<Rule>`) ट्री को बदले बिना उन्हें सरल, अनुकूलित या पुनर्लिखित करने का मानक तरीका है।
- **हर विज़िटर को छोटे ट्री के विरुद्ध टेस्ट करें।** विज़िटर ट्री और अपने इनपुट के शुद्ध फ़ंक्शन हैं, जो टेबल-संचालित टेस्ट को सीधा बनाता है।

## ज्ञात उपयोग

- Babel प्लगइन सिंटैक्स नोड टाइप से कुंजीबद्ध मेथड वाला एक विज़िटर ऑब्जेक्ट घोषित करते हैं, और Babel ट्रैवर्सर ट्री पर चलते हुए उन्हें कॉल करता है।
- ESLint नियम नोड-टाइप हैंडलर का एक ऑब्जेक्ट लौटाते हैं जिन्हें लिंटर सिंटैक्स ट्री पर चलते हुए कॉल करता है।
- ANTLR किसी भी व्याकरण के लिए एक विज़िटर इंटरफ़ेस जनरेट कर सकता है, हर पार्स नियम के लिए एक मेथड के साथ।
- .NET Roslyn कंपाइलर प्लेटफ़ॉर्म एनालाइज़र और कोड फ़िक्स के लिए `CSharpSyntaxVisitor` और `CSharpSyntaxWalker` बेस क्लासें देता है।
- Java का एनोटेशन प्रोसेसिंग API `javax.lang.model` में `ElementVisitor` और `TypeVisitor` परिभाषित करता है।

## संबंधित पैटर्न

- [डबल डिस्पैच](../डबल-डिस्पैच/): वह तंत्र जिसका उपयोग विज़िटर एलिमेंट और ऑपरेशन दोनों के टाइप से व्यवहार चुनने के लिए करता है।
- [कंपोज़िट](../कंपोज़िट/): वह सामान्य संरचना जिस पर एक विज़िटर चलता है; कंपोज़िट नोड विज़िटर को अपने चाइल्ड तक पहुँचाते हैं।
- [इंटरप्रेटर](../इंटरप्रेटर/): एक व्याकरण को क्लास पदानुक्रम के रूप में परिभाषित करता है; विज़िटर उसमें मूल्यांकन, प्रिंटिंग और विश्लेषण जोड़ने का सामान्य तरीका है।
- [इटरेटर](../इटरेटर/): टाइप-विशिष्ट व्यवहार के बिना एक संरचना पर चलता है; विज़िटर हर एलिमेंट टाइप के लिए व्यवहार जोड़ता है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): फ़ंक्शनल विकल्प, जिसमें पैटर्न मैचिंग `accept` और `visit` की जगह लेती है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): विज़िटर एलिमेंट क्लासों को संशोधन के लिए बंद रखता है जबकि नए ऑपरेशन के लिए खुला रहता है, और नए एलिमेंट टाइप के लिए वही गुण छोड़ देता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): यह भी व्यवहार को एक ऑब्जेक्ट में पैक करती है, लेकिन एक स्ट्रैटेजी एक इंटरफ़ेस वाला एक एल्गोरिद्म है, हर एलिमेंट टाइप के लिए एक मेथड नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Visitor की मूल कैटलॉग प्रविष्टि।
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021, अध्याय “Representing Code”। चरण-दर-चरण एक सिंटैक्स ट्री विज़िटर बनाता है और एक्सप्रेशन समस्या पर चर्चा करता है। <https://craftinginterpreters.com/representing-code.html>
- Robert C. Martin, “Acyclic Visitor”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997 में।
- Jens Palsberg और C. Barry Jay, “The Essence of the Visitor Pattern”, Proceedings of the 22nd International Computer Software and Applications Conference (COMPSAC), IEEE, 1998।
- Philip Wadler, “The Expression Problem”, java-genericity मेलिंग लिस्ट पर संदेश, 1998। वह नोट जिसने उस समस्या का नाम रखा जिसके एक पक्ष में Visitor बैठता है।
- Terence Parr, *The Definitive ANTLR 4 Reference*, Pragmatic Bookshelf, 2013। पार्स ट्री के लिए जनरेट किए गए लिसनर और विज़िटर को कवर करती है।
- Jamie Kyle, “Babel Plugin Handbook”। <https://github.com/jamiebuilds/babel-handbook>
- Refactoring.Guru, “Visitor”। <https://refactoring.guru/design-patterns/visitor>
- Wikipedia, “Visitor pattern”। <https://en.wikipedia.org/wiki/Visitor_pattern>
