---
title: पूरा ऑब्जेक्ट बनाए रखें
slug: पूरा-ऑब्जेक्ट-बनाए-रखें
category: refactorings
kind: refactoring
summary: जब एक caller एक object से कई मान केवल उन्हें एक function को पास करने के लिए निकालता है, तो object को स्वयं पास करें और function को वह पढ़ने दें जिसकी इसे ज़रूरत है।
aliases:
  - पूरा ऑब्जेक्ट सुरक्षित रखें
  - पूरा ऑब्जेक्ट पास करें
  - Preserve Whole Object
tags:
  - refactoring
  - parameters
  - functions
  - coupling
related:
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - लंबी-पैरामीटर-सूची
  - डेटा-क्लम्प्स
  - फ़ीचर-एनवी
  - पैरामीटर-को-क्वेरी-से-बदलें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़ंक्शन-स्थानांतरित-करें
  - डिमीटर-का-नियम
---
# पूरा ऑब्जेक्ट बनाए रखें

## सारांश

Preserve Whole Object parameters के एक समूह को जो सभी एक ही object से पढ़े गए थे एक अकेले parameter से बदलता है: object स्वयं। `discountFor(customer.tier, customer.joinedAt, customer.lifetimeSpendCents)` के बजाय, caller `discountFor(customer)` लिखता है और function तीन मानों को स्वयं पढ़ता है। यह Martin Fowler की *Refactoring* में API refactorings में से एक है, और यह parameter सूचियों को छोटा करता है, callers से दोहराए unpacking कोड को हटाता है, और function को अधिक लचीला बनाता है जब इसे बाद में उसी object से एक और मान की ज़रूरत होती है।

## प्रेरणा

उस pattern को देखें जहाँ एक caller एक object को केवल इसलिए अलग करता है ताकि एक function टुकड़ों को वापस जोड़ सके। caller को टुकड़ों की परवाह नहीं है; यह एक ग्राहक रखता है और एक छूट चाहता है। हर call site वही unpacking दोहराती है, और हर एक एक स्थान है जहाँ कोई `customer.joinedAt` पास कर सकता है जहाँ `customer.lastOrderAt` का मतलब था, क्योंकि दोनों तिथियाँ हैं और compiler उन्हें अलग नहीं बता सकता।

पूरा object पास करना एक साथ कई चीज़ें ठीक करता है:

- **छोटी parameter सूचियाँ।** एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) पढ़ने में कठिन और ग़लत करने में आसान है, विशेष रूप से जब कई parameters एक type साझा करते हैं। एक अच्छी तरह typed parameter का दुरुपयोग कठिन है।
- **कम दोहराया unpacking।** हर caller जिसने `a.x, a.y, a.z` किया `a` तक सिकुड़ जाता है। वह unpacking [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) का एक छोटा टुकड़ा है, हर call site पर दोहराया गया।
- **आसान विकास।** जब छूट नियम बाद में ग्राहक के क्षेत्र पर भी निर्भर करता है, तो आप function body बदलते हैं और कुछ नहीं। अलग parameters के साथ आप हर caller बदलेंगे, जो [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) का आकार है।
- **तर्क कहाँ होना चाहिए इसके बारे में एक स्पष्ट संकेत।** एक बार function एक `Customer` लेता है और अपनी पूरी body उस ग्राहक से प्रश्न पूछने में बिताता है, यह स्पष्ट है कि तर्क `Customer` पर ही रह सकता है। Fowler इसे सीधे उठाते हैं: जब एक object के कई टुकड़े एक साथ एक function में यात्रा करते हैं, तो यह अक्सर [फ़ीचर एनवी](../फ़ीचर-एनवी/) को प्रकट करता है, और एक [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) अगला कदम है।

सामान्य आपत्ति coupling है। एक function जो तीन संख्याएँ लेता है किसी पर निर्भर नहीं करता; एक function जो एक `Customer` लेता है `Customer` type पर निर्भर करता है। वह आपत्ति वास्तविक है, और यह इस refactoring को लागू न करने का मुख्य कारण है (नीचे देखें)। लेकिन अधिकांश application कोड में function पहले से अवधारणात्मक रूप से domain object के बारे में जानता है; अलग parameters केवल उस तथ्य को छिपाते हैं। TypeScript में आपके पास एक मध्य मार्ग भी है जो अन्य भाषाओं में नहीं है: [structural typing](https://en.wikipedia.org/wiki/Structural_type_system) के कारण, आप पूरा object स्वीकार कर सकते हैं जबकि केवल उस टुकड़े को घोषित करते हैं जिसका आप उपयोग करते हैं, उदाहरण के लिए `Pick<Customer, "tier" | "joinedAt" | "lifetimeSpendCents">`। callers object पास करते हैं; function उन fields से अलग रहता है जिन्हें यह नहीं पढ़ता।

Preserve Whole Object [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) के क़रीब है, और दोनों को भ्रमित करना आसान है। Introduce Parameter Object तब लागू होता है जब मानों का एक समूह एक साथ यात्रा करता है लेकिन अभी तक कोई object उन्हें नहीं रखता: आप [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) के लिए एक नया type बनाते हैं। Preserve Whole Object तब लागू होता है जब object पहले से मौजूद है और caller इसे अलग कर रहा है। अगर आप ख़ुद को एक नया `DiscountInputs` type लिखते पाते हैं जिसके fields सीधे `Customer` से कॉपी किए गए हैं, तो आप शायद इसके बजाय Preserve Whole Object चाहते हैं।

## प्रक्रिया

Fowler का दूसरा संस्करण एक क्रम का वर्णन करता है जो हर कदम पर कोड को काम करता रखता है और तब भी काम करता है जब आप सभी callers को एक साथ नहीं बदल सकते।

1. **उस parameter सूची के साथ एक ख़ाली function बनाएँ जो आप चाहते हैं।** इसे एक अस्थायी, आसानी से खोजने योग्य नाम दें, जैसे `discountForCustomer`। यह पूरा object लेता है।
2. **नए function को पुराने को call करने दें।** body में, object को unpack करें और प्रत्यायोजित करें: `return discountFor(c.tier, c.joinedAt, c.lifetimeSpendCents)`। type checker चलाएँ।
3. **हर caller को नए function का उपयोग करने के लिए बदलें, एक-एक करके।** हर बदलाव के बाद परीक्षण चलाएँ। कुछ callers के पास अब local variables हो सकते हैं जो केवल पुरानी call को खिलाने के लिए मौजूद थे; उन्हें [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/) या [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/) के साथ हटाएँ।
4. **पुराने function को नए में inline करें।** एक बार कोई और मूल को call नहीं करता, [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) लागू करें ताकि तर्क नए function में रहे और सीधे object से पढ़े।
5. **नए function का नाम मूल नाम में बदलें** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ, और callers को update करें। “Rename Symbol” का समर्थन करने वाले editors यह एक कदम में करते हैं।

हर caller को हिलना ज़रूरी नहीं है। अगर एक caller मानों को एक object के बजाय कई स्रोतों (एक form, एक query परिणाम, एक message) से इकट्ठा करता है, तो इसे अभी पुराने function पर छोड़ दें। migrate करते समय आप दोनों functions को साथ-साथ रख सकते हैं, और बाद में तय कर सकते हैं कि क्या उस caller को एक उचित object बनाना चाहिए या primitive संस्करण रखना चाहिए।

अगर आपका editor डिफ़ॉल्ट expressions के साथ “Change Signature” का समर्थन करता है, तो यह कभी-कभी चरण 1 से 4 एक बार में कर सकता है। परिणाम की समीक्षा करें, क्योंकि tools कभी-कभी call sites पर अब-अप्रयुक्त local variables छोड़ देते हैं।

## उदाहरण

एक subscription business एक plan को renew करते समय एक loyalty छूट की गणना करता है। नियम ग्राहक के tier, वे कितने समय से ग्राहक हैं, और उन्होंने कितना खर्च किया है पर निर्भर करता है।

```typescript
type Tier = "basic" | "plus" | "pro";

interface Customer {
  id: string;
  name: string;
  tier: Tier;
  joinedAt: Date;
  lifetimeSpendCents: number;
  region: "us" | "eu" | "apac";
}

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function loyaltyDiscountRate(
  tier: Tier,
  joinedAt: Date,
  lifetimeSpendCents: number,
  asOf: Date,
): number {
  const years = (asOf.getTime() - joinedAt.getTime()) / MS_PER_YEAR;
  let rate = tier === "pro" ? 0.05 : tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (lifetimeSpendCents >= 500_000) rate += 0.03;
  return Math.min(rate, 0.1);
}
```

तीन अलग स्थान इसे call करते हैं: renewal job, checkout page, और account dashboard जो अगले वर्ष की कीमत का पूर्वावलोकन करता है।

```typescript
// renewal job
const rate = loyaltyDiscountRate(
  customer.tier,
  customer.joinedAt,
  customer.lifetimeSpendCents,
  runDate,
);

// account dashboard
const preview = loyaltyDiscountRate(
  account.owner.tier,
  account.owner.joinedAt,
  account.owner.lifetimeSpendCents,
  new Date(),
);
```

हर caller उसी क्रम में वही तीन fields unpack करता है। अब business चाहता है कि EU ग्राहकों को एक अतिरिक्त प्रतिशत मिले। वर्तमान signature के साथ, इसका मतलब एक चौथा ग्राहक-व्युत्पन्न parameter और हर call site पर एक संपादन है।

**चरण 1 और 2: एक नया function जो प्रत्यायोजित करता है।**

```typescript
export function loyaltyDiscountRateFor(customer: Customer, asOf: Date): number {
  return loyaltyDiscountRate(
    customer.tier,
    customer.joinedAt,
    customer.lifetimeSpendCents,
    asOf,
  );
}
```

**चरण 3: callers को एक-एक करके ले जाएँ,** हर एक के बाद परीक्षण चलाते हुए।

```typescript
const rate = loyaltyDiscountRateFor(customer, runDate);
const preview = loyaltyDiscountRateFor(account.owner, new Date());
```

**चरण 4 और 5: inline करें और नाम बदलें।** पुराने function पर कोई callers न बचने के साथ, इसकी body को नए में मोड़ें और मूल नाम वापस लें। यह वह स्थान भी है जहाँ TypeScript आपको निर्भरता को संकीर्ण करने देता है। parameter type केवल उन fields को नाम देता है जिन्हें नियम पढ़ता है, इसलिए एक परीक्षण एक छोटा literal पास कर सकता है और function `name` या `id` से नहीं जुड़ा है।

```typescript
export type LoyaltyProfile = Pick<
  Customer,
  "tier" | "joinedAt" | "lifetimeSpendCents" | "region"
>;

export function loyaltyDiscountRate(customer: LoyaltyProfile, asOf: Date): number {
  const years = (asOf.getTime() - customer.joinedAt.getTime()) / MS_PER_YEAR;
  let rate = customer.tier === "pro" ? 0.05 : customer.tier === "plus" ? 0.03 : 0;
  if (years >= 3) rate += 0.02;
  if (customer.lifetimeSpendCents >= 500_000) rate += 0.03;
  if (customer.region === "eu") rate += 0.01;
  return Math.min(rate, 0.1);
}
```

EU नियम एक स्थान पर आया। callers नहीं बदले, क्योंकि वे पहले से ग्राहक पास कर रहे थे।

```typescript
const rate = loyaltyDiscountRate(customer, runDate);

// In a unit test, a literal that satisfies the narrowed type is enough.
const rateForTest = loyaltyDiscountRate(
  { tier: "plus", joinedAt: new Date("2021-01-01"), lifetimeSpendCents: 120_000, region: "eu" },
  new Date("2026-01-01"),
);
```

ध्यान दें कि `asOf` एक parameter रहा। यह ग्राहक से नहीं आता, और इसे पास करना function को deterministic और परीक्षण योग्य रखता है। यह [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/) का एक जानबूझकर उपयोग है: तिथि एक input है, कुछ ऐसा नहीं जिसे function को खोजना चाहिए।

अब body देखें। हर पंक्ति ग्राहक से एक प्रश्न पूछती है। यह एक संकेत है कि नियम एक method के रूप में एक `Customer` या `LoyaltyProfile` class पर हो सकता है, और एक [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) इसे वहाँ ले जाएगा। वह कदम उठाना है या नहीं यह इस पर निर्भर करता है कि क्या आपका codebase ग्राहकों को सादे data के रूप में या समृद्ध objects के रूप में model करता है; दोनों उचित हैं।

## कब उपयोग करें

- **जब कॉलर्स एक ही ऑब्जेक्ट से दो या अधिक मान केवल उन्हें आगे पास करने के लिए खींचते हैं।** हर कॉल साइट पर दोहराया एक्स.ए, एक्स.बी, एक्स.सी सबसे स्पष्ट संकेत है।
- **जब फ़ंक्शन को बाद में उस ऑब्जेक्ट से अधिक डेटा की ज़रूरत होने की संभावना है।** व्यावसायिक नियम बढ़ते हैं। ऑब्जेक्ट पास करने का मतलब है कि अगला फ़ील्ड एक फ़ंक्शन में बदलाव है, हर कॉलर में नहीं।
- **जब कई पैरामीटर एक टाइप साझा करते हैं और अदला-बदली करना आसान है।** एक पंक्ति में दो तिथियाँ या तीन संख्याएँ एक होने की प्रतीक्षा में दुर्घटना हैं; एक ऑब्जेक्ट पैरामीटर ग़लत क्रम में पास नहीं हो सकता।
- **जब आप तर्क को ऑब्जेक्ट पर ले जाने की तैयारी कर रहे हैं।** पहले पूरा ऑब्जेक्ट लेना फ़ंक्शन की इस पर निर्भरता को स्पष्ट बनाता है, जो [फ़ीचर एनवी](../फ़ीचर-एनवी/) का इलाज करने के लिए एक [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) की तैयारी करता है।
- **जब कैली पहले से ऑब्जेक्ट के मॉड्यूल पर निर्भर करता है।** अगर फ़ंक्शन टाइप के समान मॉड्यूल या परत में रहता है, तो ऑब्जेक्ट पास करना कोई नया कपलिंग नहीं जोड़ता।

## कब उपयोग न करें

- **जब function को object के type पर निर्भर नहीं होना चाहिए।** एक सामान्य utility, जैसे एक तिथि-अंतर helper या एक मुद्रा formatter, को एक `Customer` नहीं लेना चाहिए। primitives पास करना इसे codebase में पुन: उपयोग योग्य रखता है। एक निम्न-स्तरीय module को एक उच्च-स्तरीय domain type से जोड़ना आपकी निर्भरताओं को उलटता है।
- **जब callee एक अन्य bounded context या सर्विस में रहता है।** एक module, package, या network सीमा के पार एक पूरी आंतरिक entity पास करना इसके आकार को लीक करता है। केवल वे मान भेजें जिनकी दूसरी तरफ़ को ज़रूरत है, या उस सीमा से संबंधित एक समर्पित type।
- **जब function एक मान का उपयोग करता है।** `formatTier(customer.tier)` `formatTier(customer)` से स्पष्ट है। refactoring एक ही स्रोत से दो या अधिक मानों के साथ अपनी कीमत वसूलती है।
- **जब सभी callers के पास पूरा object नहीं है।** अगर कुछ callers एक form, एक query परिणाम, या एक message से मान बनाते हैं, तो उन्हें एक नक़ली `Customer` बनाने के लिए मजबूर करना मूल parameter सूची से बदतर है। एक छोटा type परिभाषित करने के लिए [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) का उपयोग करें जिसे दोनों पक्ष प्रदान कर सकें, या `Pick` के साथ parameter को संकीर्ण करें।
- **जब object परिवर्तनशील और साझा है, और function बाद में चलता है।** एक ऐसे function को object पास करना जो इसे संग्रहीत करता है या asynchronously चलता है का मतलब है कि function object को उस क्षण जैसा है वैसा देखता है, call के समय जैसा था वैसा नहीं। अगर caller का मतलब एक snapshot पास करना था, तो मान या एक प्रति पास करें।
- **जब यह एक सुरक्षा या गोपनीयता सतह को चौड़ा करेगा।** एक function जो अपने arguments को log या serialize करता है अब पूरे object को संभालेगा, email या payment विवरण जैसे fields सहित जिनकी इसे कभी ज़रूरत नहीं थी।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog एक प्रत्यक्ष उलटा नाम नहीं देती। व्यवहार में, जब आपको एक function को एक type से अलग करने की ज़रूरत होती है, तो आप [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ इसके signature को केवल उन मानों को लेने के लिए बदलते हैं जिनका यह उपयोग करता है, और callers फिर से object को unpack करते हैं। TypeScript में, `Pick` या एक छोटे interface के साथ parameter type को संकीर्ण करना अक्सर call sites बदले बिना आपको वह अलगाव देता है।

## संबंधित पैटर्न

- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): भाई-बहन जब अभी तक कोई object मानों को नहीं रखता; एक बनाएँ, फिर इसे पास करें।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह code smell जिसका यह refactoring सबसे अधिक बार इलाज करती है।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): मान जो हमेशा एक साथ यात्रा करते हैं; अगर वे पहले से एक object में रहते हैं, तो इसे सुरक्षित रखें।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): एक function जो एक object से कई fields पढ़ता है उस object पर हो सकता है।
- [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/): एक parameter हटाता है जिसे function स्वयं निकाल सकता है, अक्सर उस पूरे object से जिसे आप अब पास करते हैं।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): signatures को नया आकार देने के लिए सामान्य refactoring, अंतिम नाम बदलने के कदम में उपयोग की गई।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): लगातार अनुवर्ती एक बार object पर function की निर्भरता स्पष्ट है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): एक अनुस्मारक कि वह object पास करें जिससे function सीधे बात करता है, न कि एक दूर का स्वामी जिसके ज़रिए इसे navigate करना पड़े।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, यहाँ उपयोग की गई प्रत्यायोजित-function प्रक्रिया के साथ Preserve Whole Object को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Preserve Whole Object”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल catalog प्रविष्टि और संबंधित “Long Parameter List” smell।
- Alexander Shvets, “Preserve Whole Object”, Refactoring.Guru। <https://refactoring.guru/preserve-whole-object>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 7 चर्चा करता है कि routine parameters कैसे चुनें और parameter सूचियों को छोटा कैसे रखें।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 3, “Functions”, function arguments और argument objects पर।
- TypeScript Handbook, “Utility Types”, `Pick` सहित। <https://www.typescriptlang.org/docs/handbook/utility-types.html>
- Wikipedia, “Coupling (computer programming)”। <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
