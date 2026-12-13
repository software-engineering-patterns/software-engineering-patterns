---
title: रहस्यमय नाम
slug: रहस्यमय-नाम
category: code-smells
kind: code-smell
summary: एक function, variable, field, type, या module जिसका नाम नहीं बताता कि यह क्या करता है या क्या रखता है, इसलिए हर पाठक को कोड से इसके अर्थ को उलटे इंजीनियर करना पड़ता है।
aliases:
  - रहस्यमय नाम
  - असंप्रेषी नाम
  - ख़राब नामकरण
  - Mysterious Name
  - Uncommunicative Name
  - Poor Naming
tags:
  - readability
  - naming
  - refactoring
  - maintainability
related:
  - वेरिएबल-का-नाम-बदलें
  - फ़ील्ड-का-नाम-बदलें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - सर्वव्यापी-भाषा
  - इरादा-प्रकट-करने-वाला-इंटरफ़ेस
  - मैजिक-नंबर
  - टिप्पणियाँ
  - फ़्लैग-आर्गुमेंट
---
# रहस्यमय नाम

## सारांश

एक Mysterious Name एक identifier है जो अपना अर्थ छिपाता है: `calc`, `data2`, `tmp`, `handle`, `mgr`, `f`। आप इसका उपयोग करने वाला कोड पढ़ सकते हैं और फिर भी नहीं जान सकते कि यह क्या दर्शाता है, इसलिए आप परिभाषा खोलते हैं, फिर परिभाषा के callers, और हर बार अपने दिमाग़ में अर्थ फिर से बनाते हैं। Martin Fowler इसे *Refactoring* के दूसरे संस्करण में [code smells](https://en.wikipedia.org/wiki/Code_smell) की सूची में पहले रखते हैं, क्योंकि स्पष्ट नाम सबसे सस्ती और सबसे प्रभावी चीज़ हैं जो आप पठनीयता के लिए कर सकते हैं। William Wake की *Refactoring Workbook* उसी smell को “Uncommunicative Name” कहती है।

## लक्षण

- छोटे scopes के बाहर एकल अक्षर या संक्षिप्त रूप: `d`, `r`, `qty2`, `custAcctMgr`।
- सामान्य शब्द जो किसी भी चीज़ पर फ़िट होते हैं: `data`, `info`, `item`, `value`, `result`, `process`, `handle`, `manager`, `util`, `helper`।
- क्रमांकित भाई-बहन: `calculate` और `calculate2`, `order` और `orderNew`, `tmp` और `tmp1`।
- नाम जो उद्देश्य के बजाय तंत्र का वर्णन करते हैं: `loopThroughList`, `stringMap`, `doHttpCall`।
- नाम जो झूठ बोलते हैं। `getUser` जो कोई मौजूद न होने पर एक user बनाता है, `isValid` जो save भी करता है, `total` जो tax को बाहर रखता है जबकि codebase में हर अन्य “total” इसे शामिल करता है।
- घोषणाओं के बगल में टिप्पणियाँ जो नाम का अनुवाद करती हैं: `let t = 0; // total in cents`।
- boolean parameters जिनका अर्थ call site पर अदृश्य है: `calc(lines, true, 0.0825)`।
- समीक्षक code review में बार-बार “यह क्या है?” पूछते हैं, या नए टीम सदस्य उसी identifier के बारे में वही प्रश्न पूछते हैं।

## यह नुकसानदेह क्यों है

कोड जितना लिखा जाता है उससे कहीं अधिक बार पढ़ा जाता है। हर बार जब कोई एक रहस्यमय नाम पढ़ता है, वे एक छोटा कर चुकाते हैं: identifier को कार्यशील memory में रखें, जाकर पता करें कि इसका क्या मतलब है, वापस आएँ, और इसे न भूलने का प्रयास करें। Felienne Hermans की *The Programmer's Brain* वर्णन करती है कि यह महँगा क्यों है: कार्यशील memory छोटी है, और हर अस्पष्ट प्रतीक एक slot घेरता है जो वास्तविक समस्या रख सकता था।

कर चार तरीकों से बढ़ता है।

- **ग़लत पढ़ना bugs बन जाता है।** अगर `amount` एक module में dollars में और दूसरे में cents में है, तो कोई अंततः उन्हें जोड़ता है। `amountCents` जैसा नाम उस ग़लती को उस पंक्ति पर दृश्य बनाता है जहाँ यह होती है।
- **खोज काम करना बंद कर देती है।** आप हर उस स्थान के लिए grep नहीं कर सकते जहाँ कोड sales tax संभालता है अगर tax दर को एक file में `r` और दूसरी में `pct` कहा जाता है।
- **डिज़ाइन समस्याएँ छिपती हैं।** एक function जिसे आप नाम नहीं दे सकते आमतौर पर एक से अधिक काम करता है, या कुछ ऐसा करता है जिसे आप अभी पूरी तरह नहीं समझते। `processOrder` जैसा एक अस्पष्ट नाम एक function को किसी के ध्यान दिए बिना बढ़ने देता है कि यह अब validate करता है, कीमत लगाता है, stock आरक्षित करता है, और email भेजता है। एक सटीक नाम उस बहाव को स्पष्ट बना देता।
- **ज्ञान दिमाग़ों में रहता है।** लेखक जानता है कि `f` का क्या मतलब है। जब वे छोड़ते हैं, वह ज्ञान उनके साथ जाता है, और अगले व्यक्ति को इसे व्यवहार से फिर से खोजना पड़ता है, अक्सर एक debugger के अंतर्गत कोड चलाकर।

*Refactoring* में Fowler का बिंदु यह है कि नाम बदलना सौंदर्य नहीं है। जब आप एक अच्छा नाम खोजने के लिए संघर्ष करते हैं, संघर्ष जानकारी है: यह आपको बताता है कि डिज़ाइन उलझा है।

## कारण

- **नामकरण कठिन है, और पहला मसौदा दबाव में लिखा जाता है।** Phil Karlton का प्रसिद्ध व्यंग्य नामकरण को computer science की दो कठिन चीज़ों में से एक के रूप में सूचीबद्ध करता है, और Fowler की bliki प्रविष्टि “TwoHardThings” रूपांतरों को इकट्ठा करती है। पहला नाम अक्सर एक placeholder है जिस पर कभी फिर से विचार नहीं किया गया।
- **समझ कोड के बाद आती है।** आप एक function को नाम देते हैं इससे पहले कि आप ठीक से जानें कि यह क्या बनेगा। एक बार यह काम करता है, नाम अब मेल नहीं खाता।
- **नाम बदलने का डर।** परीक्षणों या अच्छी tooling के बिना codebases में, नाम बदलना जोखिम भरा लगता है, इसलिए लोग बुरे नामों को अकेला छोड़ देते हैं। सार्वजनिक APIs में exported नाम और भी जोखिम भरे लगते हैं।
- **अन्य environments से आदतें।** छोटे नाम तब अर्थपूर्ण थे जब identifiers की लंबाई सीमाएँ थीं या जब screens 80 columns चौड़ी थीं। वे उन भाषाओं और editors में चले आए जहाँ वे सीमाएँ चली गई हैं।
- **लापता domain शब्दावली।** अगर टीम के पास business अवधारणाओं के लिए कोई साझा शब्द नहीं, तो developers अपने आविष्कार करते हैं, और हर एक अलग आविष्कार करता है। यही [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) संबोधित करती है।
- **एक निचली परत से नाम कॉपी करना।** `STS_CD` नामक एक database column `stsCd` नामक एक field बन जाता है और कोड में ऊपर की ओर फैलता है।

## उदाहरण

यह function एक online store की checkout सर्विस में रहता है। यह काम करता है, इसके परीक्षण हैं, और कोई इसे छूना नहीं चाहता।

```typescript
interface Itm {
  s: string;
  q: number;
  p: number;
  t: number;
}

export function calc(d: Itm[], f: boolean, r: number): number {
  let tmp = 0;
  for (const x of d) {
    let v = x.q * x.p;
    if (x.t === 2) v = v * 0.9;
    tmp += v;
  }
  if (f) tmp = tmp + tmp * r;
  return Math.round(tmp);
}

// Somewhere in the checkout handler:
const res = calc(cart.lines, !customer.taxExempt, region.rate);
```

`calc` को समझने के लिए आपको प्रश्नों की एक सूची का उत्तर देना होगा। `t === 2` क्या है? (एक pricing tier; 2 का मतलब “member” है।) क्या `p` dollars या cents में है? (cents।) `0.9` क्या है? (एक 10 प्रतिशत member छूट।) `f` क्या करता है? (यह तय करता है कि sales tax जोड़ना है या नहीं।) `r` क्या है? (shipping region के लिए sales tax दर।) इसमें से कुछ भी कहीं नहीं लिखा है सिवाय उन लोगों के दिमाग़ों के जिन्होंने इसे लिखा।

यहाँ नाम बदलावों की एक श्रृंखला, एक [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), और magic numbers को नामित मानों से बदलने के बाद वही तर्क है। व्यवहार समान है।

```typescript
type Cents = number;
type PricingTier = "standard" | "member";

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: Cents;
  pricingTier: PricingTier;
}

const MEMBER_DISCOUNT_RATE = 0.1;

function lineSubtotalCents(line: CartLine): Cents {
  const gross = line.quantity * line.unitPriceCents;
  return line.pricingTier === "member" ? gross * (1 - MEMBER_DISCOUNT_RATE) : gross;
}

export function cartTotalCents(lines: readonly CartLine[], salesTaxRate: number): Cents {
  const subtotal = lines.reduce((sum, line) => sum + lineSubtotalCents(line), 0);
  return Math.round(subtotal * (1 + salesTaxRate));
}

// The checkout handler now reads like a sentence.
const salesTaxRate = customer.taxExempt ? 0 : region.salesTaxRate;
const totalCents = cartTotalCents(cart.lines, salesTaxRate);
```

अक्षरों से आगे तीन चीज़ें बदलीं। boolean `f` ग़ायब हो गया: एक शून्य tax दर का मतलब पहले से “कोई tax नहीं” है, इसलिए caller tax छूट को वहाँ व्यक्त करता है जहाँ निर्णय होना चाहिए ([फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/) देखें)। संख्यात्मक tier code string literals का एक union बन गया, इसलिए `2` अब किसी अन्य tier से भ्रमित नहीं हो सकता। और इकाई नामों में दिखती है (`Cents`, `unitPriceCents`), जो एक dollars-plus-cents bug को देखते ही ग़लत दिखाता है।

अगर `calc` एक साझा package से exported है और अन्य टीमें इसे call करती हैं, तो आप इसे एक commit में नाम नहीं बदल सकते। [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के migration रूप का उपयोग करें: नया function जोड़ें, पुराने को इसे सौंपने दें, पुराने को deprecated चिह्नित करें, और callers के जाने के बाद इसे हटा दें।

```typescript
/** @deprecated Use cartTotalCents. Remove after the mobile app release that stops calling it. */
export function calc(d: CartLine[], f: boolean, r: number): Cents {
  return cartTotalCents(d, f ? r : 0);
}
```

## मददगार रीफ़ैक्टरिंग

- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): locals और parameters के लिए रोज़मर्रा का सुधार। एक typed भाषा और एक IDE rename command के साथ, यह लगभग जोखिम-मुक्त है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): functions और methods का नाम बदलता है, और उनके parameters को फिर से आकार देता है जब नाम बदलाव प्रकट करता है कि inputs भी ग़लत थे। प्रकाशित APIs के लिए इसकी migration यांत्रिकी का उपयोग करें।
- [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/): records और classes में fields का नाम बदलता है। एक स्थानीय नाम बदलाव से कठिन जब field persisted या serialized है, क्योंकि पुराना नाम databases और JSON payloads में जीवित रहता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): जब कोड के एक block को इसे समझाने के लिए एक टिप्पणी चाहिए, तो इसे निकालें और function नाम को स्पष्टीकरण ले जाने दें।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): `x.q * x.p` जैसे एक उप-अभिव्यक्ति को एक नाम देता है।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): `0.9` और `2` को नामित स्थिरांकों में बदलता है ([मैजिक नंबर](../मैजिक-नंबर/) देखें)।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): जब एक नाम को बार-बार एक इकाई प्रत्यय चाहिए, तो एक छोटा type इसके बजाय अर्थ ले जा सकता है।

एक व्यावहारिक दृष्टिकोण “प्रक्रिया के रूप में नामकरण” है, एक वाक्यांश जिसका उपयोग Arlo Belshee ने इस विषय पर लेखों की एक श्रृंखला के लिए किया: आपको एक चरण में पूर्ण नाम की ज़रूरत नहीं। एक बेतुके नाम से एक ईमानदार नाम पर जाएँ (“`doesTaxAndDiscountAndRounding`”), फिर function को तब तक विभाजित करें जब तक हर टुकड़े का एक नाम न हो जो ईमानदार और छोटा दोनों हो।

## कब उपयोग करें

इन स्थितियों में एक छोटा या संक्षिप्त नाम सहना उचित है:

- बहुत छोटे स्कोप, जहाँ परिभाषा और हर उपयोग एक स्क्रीन पर फ़िट होते हैं: तीन-पंक्ति लूप में `i`, एक तुलनित्र में `a` और `b`, निर्देशांकों के लिए `x` और `y`।
- डोमेन या भाषा में मज़बूत परिपाटियाँ, जहाँ छोटा नाम स्पष्ट वाला है: `id`, `url`, `db`, एक अनुरोध संदर्भ के लिए `ctx`, एक जेनेरिक टाइप पैरामीटर के लिए `T`, एक कैच ब्लॉक में `err`।
- गणितीय या वैज्ञानिक कोड जो एक प्रकाशित सूत्र को प्रतिबिंबित करता है, जहाँ `mu`, `sigma`, और `n` उस शोधपत्र से मेल खाते हैं जिसके विरुद्ध पाठक जाँच रहा है। एक टिप्पणी में सूत्र का हवाला दें।
- फेंकने योग्य स्पाइक और खोजपूर्ण नोटबुक जो हटा दी जाएँगी, जब तक वे वास्तव में हटाई जाती हैं।
- उत्पन्न कोड, जहाँ आप जनरेटर ठीक करते हैं, उसका आउटपुट नहीं।

## कब उपयोग न करें

इन स्थितियों में नाम बदलें, और इसे टालें नहीं:

- identifier exported है, एक सार्वजनिक API में दिखता है, या एक module सीमा पार करता है। इसके पाठकों के पास आसपास का संदर्भ नहीं है।
- नाम में एक इकाई या अर्थ है जो ग़लत या लापता है, और मान धन, समय, या एक मात्रा है जिसे भ्रमित किया जा सकता है (cents बनाम dollars, seconds बनाम milliseconds, UTC बनाम स्थानीय)।
- नाम व्यवहार के बारे में झूठ बोलता है, उदाहरण के लिए एक “get” जो लिखता है या एक “is” जिसके side effects हैं।
- call site को समझने के लिए आपको implementation पढ़ना पड़ा, या आप यह समझाने वाली एक टिप्पणी लिखने वाले हैं कि नाम का क्या मतलब है।
- दो नाम एक अवधारणा को संदर्भित करते हैं (`customer`, `client`, `account`), या एक नाम दो अवधारणाओं को संदर्भित करता है। उन्हें टीम की domain शब्दावली के साथ संरेखित करें।
- आप पहले से कोड बदल रहे हैं। जैसे-जैसे आप चलते हैं नाम बदलना सबसे सस्ता क्षण है, और यह [बॉय स्काउट नियम](../बॉय-स्काउट-नियम/) की भावना है।

## संबंधित पैटर्न

- [मैजिक नंबर](../मैजिक-नंबर/): एक रहस्यमय नाम का निकट चचेरा भाई, जहाँ एक literal मान का कोई नाम ही नहीं है।
- [टिप्पणियाँ](../टिप्पणियाँ/): टिप्पणियाँ जो समझाती हैं कि एक identifier का क्या मतलब है अक्सर इस smell के लिए एक दुर्गंधनाशक हैं; एक बेहतर नाम ज़रूरत हटा देता है।
- [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/): boolean parameters हर call site पर रहस्यमय हैं, भले ही parameter स्वयं अच्छी तरह नामित हो।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): `amountCents` जैसे नाम एक कदम आगे हैं; एक `Money` type अक्सर उसके बाद का कदम है।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): domain-driven डिज़ाइन अभ्यास जो एक टीम को नामों के लिए एक साझा शब्दावली देता है।
- [इरादा प्रकट करने वाला इंटरफ़ेस](../इरादा-प्रकट-करने-वाला-इंटरफ़ेस/): डिज़ाइन सिद्धांत कि नामों को प्रभाव और उद्देश्य का वर्णन करना चाहिए, तंत्र का नहीं।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): एक function जिसे नाम देना कठिन है अक्सर बहुत अधिक कर रहा है।
- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/) और [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): मुख्य refactorings जो smell हटाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “CodeSmell”, martinfowler.com, 2006। <https://martinfowler.com/bliki/CodeSmell.html>
- Martin Fowler, “TwoHardThings”, martinfowler.com। <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 2, “Meaningful Names”।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004।
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021। <https://www.manning.com/books/the-programmers-brain>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Wikipedia, “Naming convention (programming)”। <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
