---
title: डेड कोड
slug: डेड-कोड
category: code-smells
kind: code-smell
summary: कोड जो कभी नहीं चल सकता, या जिसके परिणामों का कोई उपयोग नहीं करता, codebase में रखा गया जहाँ यह कुछ भी न देते हुए पढ़ने, परीक्षण, और रखरखाव का समय लेता है।
aliases:
  - मृत कोड
  - अप्रयुक्त कोड
  - अगम्य कोड
  - ज़ॉम्बी कोड
  - Dead Code
  - Unused Code
  - Unreachable Code
  - Zombie Code
tags:
  - maintainability
  - refactoring
  - code-quality
  - cleanup
related:
  - डेड-कोड-हटाएँ
  - लावा-फ़्लो
  - अनुमानित-सामान्यता
  - बोट-एंकर
  - फ़ीचर-टॉगल
  - टिप्पणियाँ
  - आलसी-एलिमेंट
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
---
# डेड कोड

## सारांश

[Dead code](https://en.wikipedia.org/wiki/Dead_code) वह कोड है जो अब कुछ भी उपयोगी नहीं करता: functions जिन्हें कोई call नहीं करता, branches जिन तक कोई input नहीं पहुँच सकता, parameters जिन्हें हमेशा अनदेखा किया जाता है, feature flags जो दो साल से “on” हैं, और comment किए कोड के blocks जिन्हें किसी ने बहाल करने का इरादा किया था। इसे अभी भी पढ़ना, compile करना, समीक्षा करना, migrate करना, और इसके परीक्षणों को पास रखना होता है, इसलिए यह कुछ भी न देते हुए हर महीने आपको पैसे खर्च करवाता है। सुधार लगभग हमेशा इसे हटाना है, क्योंकि version control इसे आपके लिए याद रखता है।

## लक्षण

- कोई callers के बिना एक function, class, या export, या जिसके एकमात्र callers इसके अपने परीक्षण हैं।
- एक शर्त द्वारा संरक्षित एक branch जो सच नहीं हो सकती, जैसे एक स्थिति मान के लिए जाँच जिसे type अब अनुमति नहीं देता, या एक बिना शर्त `return` या `throw` के बाद का कोड। compilers इसे [unreachable code](https://en.wikipedia.org/wiki/Unreachable_code) कहते हैं।
- एक parameter जिसे हर caller पास करता है और function कभी नहीं पढ़ता, या एक return मान जिसे हर caller त्याग देता है।
- एक feature toggle जिसका मान महीनों से हर environment में एक जैसा है, हर `if` का एक पक्ष स्थायी रूप से मृत छोड़ते हुए।
- comment किए कोड के blocks, अक्सर “migration होने तक रखें” जैसे एक नोट और बहुत पहले बीती एक तिथि के साथ।
- `legacy-`, `old-`, या `-v1` नामक files जो अभी भी compile होती हैं और अभी भी खोज परिणामों में दिखती हैं।
- tools इसकी रिपोर्ट करते हैं: `noUnusedLocals` और `noUnusedParameters` के साथ TypeScript compiler, ESLint का `no-unused-vars` और `no-unreachable`, या Knip जैसा एक project-व्यापी scanner जो अप्रयुक्त files, exports, और dependencies खोजता है।

## यह नुकसानदेह क्यों है

dead code सिर्फ़ इसलिए मुफ़्त नहीं है क्योंकि यह कभी नहीं चलता। इससे मिलने वाले हर पाठक को पता लगाना होता है कि क्या यह मायने रखता है। tax गणना में एक bug ठीक कर रहा एक developer दो functions, `calculateTax` और `calculateTaxV2`, पाता है, और यह जानने के लिए callers को trace करना पड़ता है कि केवल एक जीवित है। अगर वे ग़लत अनुमान लगाते हैं, तो वे मृत वाले को ठीक करते हैं, ship करते हैं, और bug अभी भी वहाँ है।

यह **सिस्टम के बारे में झूठ भी बोलता है**। एक payment method के लिए एक `case` जिसका आपने समर्थन बंद कर दिया सुझाव देता है कि आप अभी भी इसका समर्थन करते हैं। नए टीम सदस्य कोड जो कहता है उससे अपना मानसिक model बनाते हैं, और मृत branches उन्हें एक ऐसा सिस्टम सिखाती हैं जो अब मौजूद नहीं है।

यह **हर बदलाव पर कर लगाता है**। एक नाम बदलना, एक library upgrade, या एक type बदलाव को dead code को भी update करना होता है, अन्यथा build टूटता है। टीमें कोई callers न रखने वाले कोड को एक नए API संस्करण में migrate करने में वास्तविक घंटे बिताती हैं।

यह **परीक्षण suites और coverage संख्याओं को फुलाता है**। मृत functions चलाने वाले परीक्षण हमेशा पास होते हैं, हर build पर समय लेते हैं, और coverage को जीवित व्यवहार की coverage से बेहतर दिखाते हैं।

अंत में, dead code **दुर्घटना से वापस जीवित हो सकता है**, जो सबसे ख़तरनाक परिणाम है। सबसे प्रसिद्ध मामला [Knight Capital Group](https://en.wikipedia.org/wiki/Knight_Capital_Group) पर 2012 का trading नुकसान है। एक पुराने function का कोड, वर्षों से अप्रयुक्त, अभी भी servers पर मौजूद था, और एक नई release ने एक flag का पुन: उपयोग किया जिसने एक बार इसे सक्रिय किया था। एक server deployment से छूट गया, flag ने पुराने कोड को जगाया, और फ़र्म ने एक घंटे से कम में लगभग 440 million dollars खो दिए। पुराने कोड को हटाने से वह path पूरी तरह हट जाता।

## कारण

- **हटाने का डर।** “किसी को इसकी ज़रूरत हो सकती है” इसे हटाने से सुरक्षित लगता है। वर्षों में इकट्ठा यह डर [लावा फ़्लो](../लावा-फ़्लो/) anti-pattern है; dead code वह अवशेष है जो यह अलग-अलग files में छोड़ता है।
- **आवश्यकताएँ बदलीं।** एक product निर्णय एक feature को सेवानिवृत्त करता है, user interface entry point हटा दिया जाता है, और इसके पीछे का कोड रहता है।
- **अधूरी refactoring।** एक developer एक नया implementation लिखता है, callers को स्विच करता है, और पुराने को हटाना भूल जाता है।
- **feature toggles जो कभी साफ़ नहीं हुए।** release toggles अल्पकालिक होने के लिए हैं; हटाने की तिथि के बिना वे एक मृत पक्ष वाले स्थायी forks बन जाते हैं। [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) देखें।
- **भविष्य के लिए लिखा कोड।** “अगर हमें ज़रूरत हो” के लिए जोड़े गए hooks और options जिनकी कभी किसी को ज़रूरत नहीं पड़ी। यह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है; एक बार स्पष्ट हो कि ज़रूरत नहीं आएगी, यह dead code है।
- **कॉपी और पेस्ट।** एक developer एक module कॉपी करता है और इसका केवल आधा उपयोग करता है।
- **कमज़ोर tooling।** dynamic dispatch, reflection, या string-आधारित routing वाले बड़े codebases यह साबित करना कठिन बनाते हैं कि कुछ अप्रयुक्त है, इसलिए कोई प्रयास नहीं करता।

## उदाहरण

एक order सर्विस तीन साल में बढ़ी है। टीम पिछले साल एक नए pricing engine पर गई, check भुगतान सेवानिवृत्त किए, और मार्च में हर जगह एक “new checkout” toggle चालू किया।

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

const flags = { newCheckout: true }; // on in every environment since March

export function totalCents(order: Order, legacyRounding = false): number {
  const sum = order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
  // if (legacyRounding) {
  //   return Math.floor(sum / 100) * 100; // removed for EU launch, keep for now
  // }
  return sum;
}

// Old pricing engine. Replaced by PricingEngineV2 in the 2.0 release.
export function totalCentsLegacy(order: Order): number {
  let sum = 0;
  for (const line of order.lines) sum += line.unitPriceCents * line.quantity;
  return Math.round(sum * 1.0);
}

export function paymentInstructions(order: Order): string {
  if (!flags.newCheckout) {
    return "Please complete payment on the next page.";
  }
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default:
      // Checks were retired in 2023, but just in case.
      if ((order.paymentMethod as string) === "check") {
        return "Mail your check to 100 Main St.";
      }
      throw new Error(`Unknown payment method ${order.paymentMethod}`);
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  const total = totalCents(order, false);
  return { total, instructions: paymentInstructions(order) };
}
```

लगभग चालीस पंक्तियों में पाँच प्रकार का dead code है। `legacyRounding` parameter हमेशा `false` है और केवल एक टिप्पणी में पढ़ा जाता है। comment किया block एक जीवाश्म है। `totalCentsLegacy` के कोई callers नहीं हैं (एक project-व्यापी खोज और Knip दोनों इसकी पुष्टि करते हैं)। `!flags.newCheckout` branch किसी भी environment में नहीं चल सकती। “check” branch तक केवल type सिस्टम को bypass करके पहुँचा जा सकता है, और type अब checks स्वीकार नहीं करता। साफ़ किया संस्करण हर जीवित व्यवहार रखता है और कुछ नहीं:

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

export function totalCents(order: Order): number {
  return order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
}

export function paymentInstructions(order: Order): string {
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default: {
      const unreachable: never = order.paymentMethod;
      throw new Error(`Unknown payment method ${String(unreachable)}`);
    }
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  return { total: totalCents(order), instructions: paymentInstructions(order) };
}
```

`default` branch में `never` जाँच dead code नहीं है। यह एक exhaustiveness जाँच है: compiler आज branch को अगम्य साबित करता है और अगर कोई इसे संभाले बिना एक payment method जोड़ता है तो build विफल करता है। यह एक जानबूझकर guard और बचे हुए कचरे के बीच का अंतर है। toggle हटाने का मतलब इसे flag सर्विस से हटाना भी है, ताकि कोई इसे वापस पलटकर पुराने path को जगा न सके।

## मददगार रीफ़ैक्टरिंग

- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): मूल चाल। इसे हटाएँ, एक संदेश के साथ commit करें जो बताता है कि क्या हटाया गया और क्यों, और अगर आपको कभी इसकी वापस ज़रूरत हो तो version control पर भरोसा करें।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): अप्रयुक्त parameters हटाएँ, जो अक्सर callers में और dead code दृश्य बनाता है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) और [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): जब हटाने के बाद जो बचता है वह कहने के लिए कुछ न बचा एक पतला wrapper है।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): जब एक मृत subclass हटाना एक सदस्य वाली hierarchy छोड़ता है।

व्यावहारिक कदम जो हटाने को सुरक्षित बनाते हैं:

1. साबित करें कि यह अप्रयुक्त है। static references के लिए compiler और एक scanner का उपयोग करें, फिर dynamic वाले जाँचें: reflection, string द्वारा पंजीकृत routes, संदेश handlers, निर्धारित jobs, और अन्य टीमों द्वारा उपभोग किए सार्वजनिक APIs।
2. बाहर से पहुँचने योग्य किसी भी चीज़ के लिए, पहले एक log पंक्ति या एक counter जोड़ें और कुछ हफ़्तों तक production देखें। एक पूर्ण business चक्र (महीने के अंत के jobs सहित) में शून्य hits मज़बूत प्रमाण है।
3. एक छोटे, अलग commit में हटाएँ ताकि इसकी समीक्षा करना और इसे revert करना आसान हो।
4. continuous integration में `noUnusedLocals`, `noUnusedParameters`, और एक dead-export scanner चालू करें ताकि नया dead code समीक्षा समय पर पकड़ा जाए।

## कब उपयोग करें

मृत दिखने वाले कोड को सहना कुछ संकीर्ण मामलों में उचित है:

- **सार्वजनिक लाइब्रेरी एपीआई।** आपकी रिपॉज़िटरी में कोई कॉलर न रखने वाले एक एक्सपोर्टेड फ़ंक्शन के आपके उपयोगकर्ताओं के कोड में कई कॉलर हो सकते हैं। इसे डेप्रिकेट करें, एक हटाने का संस्करण घोषित करें, और तब इसे हटाएँ।
- **केवल गतिशील रूप से पहुँचने योग्य कोड।** प्लगइन एंट्री पॉइंट, रिफ़्लेक्शन लक्ष्य, और फ़्रेमवर्क हुक स्थैतिक टूल को अप्रयुक्त दिख सकते हैं। उन्हें चिह्नित करें ताकि टूल और लोग जानें कि वे जीवित हैं।
- **एक टॉगल जो अभी भी एक सक्रिय रोलआउट में है।** रोलआउट समाप्त होने तक दोनों पक्ष जीवित हैं; जिस दिन रोलआउट पूरा होता है यह मृत कोड बन जाता है।
- **संपूर्णता जाँचें और रक्षात्मक दावे** जैसे ऊपर की `never` ब्रांच। वे डिज़ाइन द्वारा अगम्य हैं और वे अपना स्थान अर्जित करते हैं।
- **एक छोटे, नियोजित माइग्रेशन के दौरान**, जब पुराने और नए पथ [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) के पीछे सह-अस्तित्व में हैं और हटाना निर्धारित है।

## कब उपयोग न करें

कोड हटाएँ जब:

- यह comment किया गया है। version control इतिहास रखता है; टिप्पणियाँ एक संग्रह नहीं हैं।
- एक function या module की एक पूर्ण business चक्र के लिए कोई production calls नहीं और कोई बाहरी उपभोक्ता नहीं।
- एक feature toggle हर जगह पूरी तरह चालू (या पूरी तरह बंद) रहा है और rollout समाप्त है।
- कोड एक library, सर्विस, या schema पर निर्भर है जिसे आप हटाने का प्रयास कर रहे हैं। dead code अक्सर वह है जो एक upgrade को रोकता है।
- आप इसे बदलने या migrate करने वाले हैं। dead code को कभी एक नए framework में port न करें।
- इसमें एक निष्क्रिय path है जिसे configuration द्वारा फिर से सक्रिय किया जा सकता है, जैसे Knight Capital मामले में। निष्क्रिय कोड जिसे अभी भी चालू किया जा सकता है एक जोखिम है, संग्रह नहीं।

## संबंधित पैटर्न

- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): वह refactoring जो इस smell को ठीक करती है।
- [लावा फ़्लो](../लावा-फ़्लो/): वह anti-pattern (कभी न हटाने की एक संगठनात्मक आदत) जो बड़े पैमाने पर dead code उत्पन्न करता है। dead code एक file में लक्षण है; Lava Flow एक सिस्टम में प्रक्रिया विफलता है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): उन ज़रूरतों के लिए लिखा कोड जो कभी नहीं आईं। यह बाद में छोड़े जाने के बजाय जन्म से अप्रयुक्त है, लेकिन इलाज वही है।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): कोड जो चलता है लेकिन स्वयं को उचित ठहराने के लिए बहुत कम करता है। dead code कुछ भी नहीं करता।
- [बोट एंकर](../बोट-एंकर/): एक अप्रयुक्त घटक या library जिसे इसलिए रखा गया क्योंकि इसे प्राप्त करना महँगा था।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): मृत branches का एक प्रमुख स्रोत जब toggles अपने rollout से अधिक जीते हैं।
- [टिप्पणियाँ](../टिप्पणियाँ/): comment किया गया कोड एक साथ दोनों smells है।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह सिद्धांत जो बहुत सारे dead code को लिखे जाने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। अभ्यासों के साथ, अपनी smells में Dead Code को सूचीबद्ध करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Remove Dead Code refactoring का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। toggle जीवनचक्र और हटाने को कवर करता है। <https://martinfowler.com/articles/feature-toggles.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। comment किए कोड के विरुद्ध तर्क देता है।
- TypeScript दस्तावेज़ीकरण, “noUnusedLocals” compiler option। <https://www.typescriptlang.org/tsconfig/#noUnusedLocals>
- ESLint दस्तावेज़ीकरण, “no-unreachable” नियम। <https://eslint.org/docs/latest/rules/no-unreachable>
- Knip, JavaScript और TypeScript projects में अप्रयुक्त files, exports, और dependencies खोजने का एक tool। <https://knip.dev/>
- Wikipedia, “Dead code”। <https://en.wikipedia.org/wiki/Dead_code>
- Wikipedia, “Knight Capital Group”। <https://en.wikipedia.org/wiki/Knight_Capital_Group>
