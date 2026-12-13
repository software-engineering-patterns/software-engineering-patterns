---
title: नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें
slug: नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
category: refactorings
kind: refactoring
summary: असामान्य मामलों को एक function के शीर्ष पर जल्दी returns के साथ संभालें, ताकि सामान्य path अब nested if और else blocks की परतों के अंदर दबा न रहे।
aliases:
  - नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें
  - गार्ड क्लॉज़
  - जल्दी रिटर्न
  - Guard Clauses
  - Early Return
tags:
  - refactoring
  - conditionals
  - readability
  - control-flow
related:
  - कंडीशनल-एक्सप्रेशन-समेकित-करें
  - कंडीशनल-को-विघटित-करें
  - एरो-कोड
  - फ़ेल-फ़ास्ट
  - स्पेशल-केस-लाएँ
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - फ़ंक्शन-निकालें
  - कंडीशनल-जटिलता
---
# नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें

## सारांश

Replace Nested Conditional with Guard Clauses एक function लेता है जिसका सामान्य path `if` और `else` के कई स्तरों में लिपटा है, और हर असामान्य मामले को शीर्ष पर एक जाँच के रूप में खींचता है जो तुरंत return (या throw) करती है। हर ऐसी जाँच एक [guard](https://en.wikipedia.org/wiki/Guard_(computer_science)) clause है। guards के नीचे जो बचता है वह मुख्य path है, बिना indent किया और खोजने में आसान। Martin Fowler *Refactoring* में conditional तर्क को सरल बनाने पर अध्याय में इस refactoring का वर्णन करते हैं, और यह त्रिकोण-आकार के [एरो कोड](../एरो-कोड/) का मानक इलाज है।

## प्रेरणा

conditionals दो स्वादों में आते हैं। पहले में, दोनों branches सामान्य व्यवहार का भाग हैं और समान रूप से महत्वपूर्ण: peak या off-peak pricing, घरेलू या अंतर्राष्ट्रीय shipping। एक `else` के साथ एक `if` इसे अच्छी तरह व्यक्त करता है, क्योंकि यह दोनों पैरों को समान भार देता है। दूसरे स्वाद में, एक path सामान्य मामला है और अन्य असामान्य स्थितियाँ हैं: account बंद है, input ख़ाली है, उपयोगकर्ता के पास अनुमति नहीं है। उन्हें nested `if` और `else` blocks के रूप में लिखना असामान्य मामलों को मुख्य तर्क के समान दृश्य भार देता है, और मुख्य तर्क को सबसे गहरा दबाता है।

Fowler का दृष्टिकोण यह है कि एक guard clause कहता है “यह दुर्लभ है, और अगर यह होता है, तो कुछ करें और बाहर निकलें”। यह पाठक के लिए एक संदेश है। यह उन्हें बताता है कि मामला मौजूद है, कि यह ठीक यहीं पूरी तरह संभाला गया है, और कि वे बाक़ी function के लिए इसे भूल सकते हैं। हर guard वह कम करता है जो पाठक को दिमाग़ में रखना पड़ता है, track करने के लिए indentation का एक और स्तर जोड़ने के बजाय।

[structured programming](https://en.wikipedia.org/wiki/Structured_programming) परंपरा से एक लंबे समय से चला आ रहा नियम है कि एक function का एक entry point और एक exit point होना चाहिए। यह उन भाषाओं में अर्थपूर्ण था जहाँ एक जल्दी निकास resource सफ़ाई को छोड़ सकता था। TypeScript में, garbage collection, `try`/`finally`, और स्पष्ट resource प्रबंधन के साथ, वह चिंता ज़्यादातर ग़ायब हो जाती है, और नियम ज़्यादातर हर branch से होकर पिरोया गया एक परिवर्तनशील `result` variable उत्पन्न करता है। Fowler इसके बारे में स्पष्ट हैं: स्पष्टता मुख्य सिद्धांत है, और अगर एक function कई exit points के साथ स्पष्ट है, तो उनका उपयोग करें।

विशिष्ट संकेत:

- कोड जो दाईं ओर बहता है: वास्तविक काम शुरू होने से पहले indentation के तीन, चार, या पाँच स्तर। [एरो कोड](../एरो-कोड/) देखें।
- शीर्ष पर घोषित एक `let result`, कई branches में assign, और नीचे एक बार return।
- `else` blocks जो अपने `if` से दूर हैं, इसलिए आप braces गिने बिना नहीं बता सकते कि वे किस शर्त के हैं।
- business तर्क के साथ मिले विशेष मामले (null input, अक्षम feature, ग़ायब अनुमति)।
- bugs जहाँ एक नई शर्त ग़लत nesting स्तर में जोड़ी गई।

## प्रक्रिया

1. **सबसे बाहरी शर्त चुनें जिसे बदला जाना चाहिए, और इसे एक guard clause में बदलें।** ज़रूरत हो तो शर्त को उलटें, ताकि guard असामान्य मामले की जाँच करे और तुरंत return (या throw) करे। “सामान्य” branch में जो कुछ भी था वह एक स्तर बाहर चला जाता है।
2. **परीक्षण चलाएँ।**
3. **दोहराएँ** अगली शर्त के लिए, अंदर की ओर काम करते हुए, जब तक मुख्य path अब nested न हो।
4. **अगर सभी guard clauses एक ही परिणाम return करते हैं,** तो उन्हें मिलाने के लिए [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/) का उपयोग करें।
5. **अब-अनावश्यक परिणाम variable हटाएँ,** हर guard से और मुख्य path से सीधे मान return करते हुए। commit करें।

शर्तों को उलटना वह स्थान है जहाँ ग़लतियाँ घुसती हैं। `if (a && b)` उलटा `if (!a || !b)` है, `if (!a && !b)` नहीं। परीक्षणों को आपको पकड़ने दें, और जहाँ आप कर सकते हैं guard predicates के लिए सकारात्मक नाम पसंद करें: नकारात्मकों की एक श्रृंखला के अंदर `if (!account.isOpen)` `if (account.status !== "open")` से बेहतर पढ़ता है।

tools मदद कर सकते हैं। WebStorm जैसे JetBrains editors एक “Invert 'if' condition” action प्रदान करते हैं, और ESLint का `no-else-return` नियम उन `else` blocks को चिह्नित करता है जो एक `return` के बाद आते हैं।

## उदाहरण

एक marketplace sellers को सप्ताह में एक बार भुगतान करता है। payout function बंद accounts, समीक्षा के अंतर्गत sellers, लंबित पहचान सत्यापन, और एक न्यूनतम payout सीमा को संभालता है, और इसने क्लासिक nested आकार विकसित किया है।

```typescript
interface Seller {
  id: string;
  accountClosed: boolean;
  underReview: boolean;
  identityVerified: boolean;
  balanceCents: number;
  currency: "USD" | "EUR" | "GBP";
}

type PayoutResult =
  | { status: "paid"; amountCents: number; transferId: string }
  | { status: "skipped"; reason: string };

const MINIMUM_PAYOUT_CENTS = 2_500;

export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  let result: PayoutResult;
  if (!seller.accountClosed) {
    if (!seller.underReview) {
      if (seller.identityVerified) {
        if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
          const transferId = sendTransfer(seller, seller.balanceCents);
          result = { status: "paid", amountCents: seller.balanceCents, transferId };
        } else {
          result = { status: "skipped", reason: "below minimum" };
        }
      } else {
        result = { status: "skipped", reason: "identity not verified" };
      }
    } else {
      result = { status: "skipped", reason: "under review" };
    }
  } else {
    result = { status: "skipped", reason: "account closed" };
  }
  return result;
}
```

दिलचस्प पंक्ति, वह जो पैसा ले जाती है, indentation के पाँचवें स्तर पर बैठती है। यह पता लगाने के लिए कि एक बंद account के साथ क्या होता है, आपको नीचे scroll करना पड़ता है और अंतिम `else` को पहले `if` से मिलाना पड़ता है।

**चरण 1 से 3: हर शर्त को एक guard में बदलें, सबसे बाहरी पहले।** पहली शर्त, “account बंद नहीं है”, बंद मामले के लिए एक guard बन जाती है। इसकी `else` branch शीर्ष पर चली जाती है और return करती है।

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };

  let result: PayoutResult;
  if (!seller.underReview) {
    if (seller.identityVerified) {
      if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
        const transferId = sendTransfer(seller, seller.balanceCents);
        result = { status: "paid", amountCents: seller.balanceCents, transferId };
      } else {
        result = { status: "skipped", reason: "below minimum" };
      }
    } else {
      result = { status: "skipped", reason: "identity not verified" };
    }
  } else {
    result = { status: "skipped", reason: "under review" };
  }
  return result;
}
```

परीक्षण चलाएँ, फिर review flag, पहचान जाँच, और न्यूनतम balance के लिए दोहराएँ।

**चरण 4 और 5: परिणाम variable हटाएँ।** guards अलग कारण return करते हैं, इसलिए वे समेकित होने के बजाय अलग रहते हैं। अस्थायी variable के पास करने के लिए कुछ नहीं बचा।

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };
  if (seller.underReview) return { status: "skipped", reason: "under review" };
  if (!seller.identityVerified) return { status: "skipped", reason: "identity not verified" };
  if (seller.balanceCents < MINIMUM_PAYOUT_CENTS) return { status: "skipped", reason: "below minimum" };

  const transferId = sendTransfer(seller, seller.balanceCents);
  return { status: "paid", amountCents: seller.balanceCents, transferId };
}

// Usage
const fakeBank = (seller: Seller, cents: number): string => `tr_${seller.id}_${cents}`;

const sellers: Seller[] = [
  { id: "S-1", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 18_450, currency: "USD" },
  { id: "S-2", accountClosed: false, underReview: false, identityVerified: false, balanceCents: 9_900, currency: "EUR" },
  { id: "S-3", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 1_200, currency: "GBP" },
];

for (const seller of sellers) {
  console.log(seller.id, runPayout(seller, fakeBank));
}
// S-1 { status: 'paid', amountCents: 18450, transferId: 'tr_S-1_18450' }
// S-2 { status: 'skipped', reason: 'identity not verified' }
// S-3 { status: 'skipped', reason: 'below minimum' }
```

हर पंक्ति अब एक वाक्य के रूप में पढ़ती है: “बंद accounts छोड़े जाते हैं”, “समीक्षा के अंतर्गत sellers छोड़े जाते हैं”। पैसे की आवाजाही बाएँ हाशिये पर है जहाँ यह होनी चाहिए। एक नया नियम जोड़ना, जैसे “प्रतिबंधित देश में sellers को छोड़ें”, एक स्पष्ट स्थान में एक अकेली नई पंक्ति है। TypeScript के [narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) को भी लाभ होता है: `if (!order.customer) return ...` जैसे एक guard के बाद, compiler जानता है कि `order.customer` बाक़ी function के लिए परिभाषित है, बिना अतिरिक्त nesting के।

### शर्तों को उलटना

कभी-कभी nested शर्तें सामान्य मामले की जाँच करती हैं और `else` असामान्य को संभालता है। पुस्तक में Fowler के दूसरे उदाहरण का ठीक वही आकार है। चाल वही है, लेकिन हर शर्त को पहले उलटना होगा।

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  let surcharge = 0;
  if (weightKg > 0) {
    if (isRemoteArea) {
      surcharge = Math.ceil(weightKg) * 150;
    }
  }
  return surcharge;
}
```

हर शर्त को उलटना दो guards देता है जो दोनों शून्य return करते हैं, जिन्हें [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/) फिर मिलाता है:

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  if (weightKg <= 0 || !isRemoteArea) return 0;
  return Math.ceil(weightKg) * 150;
}
```

## कब उपयोग करें

- **जब एक फ़ंक्शन का मुख्य पथ असामान्य मामलों की जाँचों के अंदर नेस्टेड है।** असामान्य मामलों को शीर्ष पर खींचें और मुख्य पथ को बिना इंडेंट के चलने दें।
- **जब आप कई शाखाओं में असाइन किया गया एक परिणाम वेरिएबल देखते हैं** केवल अंत में रिटर्न होने के लिए।
- **जब इनपुट या पूर्व शर्तों को मान्य कर रहे हों।** ख़राब इनपुट पर जल्दी थ्रो या रिटर्न करना [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) सिद्धांत का कोड-स्तरीय रूप है।
- **जब पहले से नेस्टेड कोड में एक नया विशेष मामला जोड़ रहे हों।** पहले समतल करें, और नया मामला एक और गार्ड बन जाता है।
- **जब टाइपस्क्रिप्ट टाइप नैरोइंग बाक़ी फ़ंक्शन को सरल बनाएगा,** जैसे शीर्ष पर अनडिफ़ाइंड या एक यूनियन के एक विशेष प्रकार को ख़ारिज करना।

## कब उपयोग न करें

- **जब दोनों branches समान रूप से सामान्य हैं।** “घरेलू या अंतर्राष्ट्रीय”, “peak या off-peak”: ये एक नियम के दो आधे हैं, और एक `if`/`else` (या [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/)) उन्हें ईमानदारी से प्रस्तुत करता है। एक को guard में बदलना संकेत देता है कि यह एक अपवाद है।
- **जब function को एक अकेले बिंदु पर सफ़ाई चलानी होगी** और आप `try`/`finally` या एक `using` घोषणा का उपयोग नहीं कर सकते। यह TypeScript में दुर्लभ है लेकिन कुछ निम्न-स्तरीय कोड में सामान्य।
- **जब इतने guards हैं कि वे तर्क को छिपाते हैं।** एक function के शीर्ष पर पंद्रह जल्दी returns एक संकेत है कि function बहुत अधिक करता है, या कि जाँचें अपने एक validation कदम में होनी चाहिए। उन्हें [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ निकालें, या उन्हें एक validator में ले जाएँ जो सभी errors एक बार में return करता है।
- **जब विशेष मामले सभी object के type पर निर्भर करते हैं।** अगर हर guard जाँचता है “क्या यह एक premium account है?”, “क्या यह एक trial account है?”, तो स्थायी सुधार [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) है।
- **जब विशेष मामला एक ग़ायब या null-जैसा object है जिसे हर जगह एक ही तरह संभाला जाता है।** हर caller में एक guard handling को दोहराता है। [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) इसे एक स्थान पर रखता है।
- **जब आपकी टीम की style guide या एक सुरक्षा मानक एकल निकास को अनिवार्य करता है।** embedded या सुरक्षा-महत्वपूर्ण सिस्टमों के लिए कुछ coding मानक करते हैं। वहाँ उनका पालन करें।

## संबंधित पैटर्न

- [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/): एक परिणाम साझा करने वाले guard clauses को एक नामित शर्त में मिलाता है।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक शर्त और इसकी branches को नाम देता है जब दोनों सामान्य मामले हैं; guards का पूरक।
- [एरो कोड](../एरो-कोड/): गहरा nested code smell जिसे यह refactoring समतल करती है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): उन guards के पीछे का सिद्धांत जो ख़राब input को तुरंत अस्वीकार करते हैं।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): एक ग़ायब या विशेष object के लिए दोहराए guards को एक ऐसे object से बदलता है जो सही व्यवहार करता है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): अगला कदम जब guards वास्तव में type पर dispatch कर रहे हैं।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): guards के एक लंबे block को एक नामित validation function में ले जाता है।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): कठिन-से-पालन branching की व्यापक smell।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”, एकल exit points की चर्चा सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Nested Conditional with Guard Clauses”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। असाधारण प्रवाह व्यक्त करने के लिए एक pattern के रूप में Guard Clause शामिल है।
- Edsger W. Dijkstra, “Guarded Commands, Nondeterminacy and Formal Derivation of Programs”, *Communications of the ACM* 18(8), 1975। programming में “guard” शब्द की उत्पत्ति। <https://doi.org/10.1145/360933.360975>
- Jeff Atwood, “Flattening Arrow Code”, Coding Horror, 2006। <https://blog.codinghorror.com/flattening-arrow-code/>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 17, “Unusual Control Structures”, एक routine से कई returns पर चर्चा करता है।
- TypeScript Handbook, “Narrowing”। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Guard (computer science)”। <https://en.wikipedia.org/wiki/Guard_(computer_science)>
