---
title: फ़ंक्शन को पैरामीटराइज़ करें
slug: फ़ंक्शन-को-पैरामीटराइज़-करें
category: refactorings
kind: refactoring
summary: अलग literal मानों के साथ एक ही काम करने वाले कई functions को एक function में मिलाएँ जो उन मानों को parameters के रूप में लेता है।
aliases:
  - फ़ंक्शन को पैरामीटराइज़ करें
  - मेथड को पैरामीटराइज़ करें
  - Parameterize Function
  - Parameterize Method
tags:
  - refactoring
  - duplication
  - functions
  - api-design
related:
  - डुप्लिकेट-कोड
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - पैरामीटर-को-क्वेरी-से-बदलें
  - खुद-को-न-दोहराएँ
  - तीन-का-नियम
  - मैजिक-लिटरल-बदलें
---
# फ़ंक्शन को पैरामीटराइज़ करें

## सारांश

Parameterize Function दो या अधिक functions पहचानता है जिनका तर्क कुछ literal मानों को छोड़कर समान है, जैसे `tenPercentRaise` और `fivePercentRaise`, और उन्हें एक function से बदलता है जो भिन्न मानों को [parameters](https://en.wikipedia.org/wiki/Parameter_(computer_programming)) के रूप में लेता है। दोहराव ग़ायब हो जाता है, और नया function आमतौर पर उन मामलों को संभालता है जिनके लिए किसी ने अभी तक एक प्रति नहीं लिखी थी। Martin Fowler इसे *Refactoring* के दूसरे संस्करण के “Refactoring APIs” अध्याय में प्रस्तुत करते हैं; पहले संस्करण में यह Parameterize Method था।

## प्रेरणा

कॉपी, paste, और एक संख्या बदलना एक feature जोड़ने का सबसे तेज़ तरीका है, और यह एक निशान छोड़ता है। आपको `freeTierUsage`, `standardTierUsage`, और `volumeTierUsage` मिलते हैं, हर एक पंद्रह पंक्तियों लंबा, दो constants में भिन्न। हर एक पढ़ने में आसान है, लेकिन मिलकर वे [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) हैं। एक में bug सुधार (मान लें, सीमा पर एक off-by-one) को तीनों में दोहराना पड़ता है, और आमतौर पर नहीं होता।

parameterize करना भिन्न literals को inputs में बदलता है:

- **तर्क एक बार मौजूद है।** सीमा bug को एक बार ठीक करें, एक बार इसका परीक्षण करें।
- **भिन्नता दृश्य हो जाती है।** callers `usageInBand(calls, 10_000, 100_000)` कहते हैं, इसलिए मायने रखने वाली संख्याएँ तीन function bodies में दबी होने के बजाय call site पर हैं।
- **नए मामले मुफ़्त हैं।** जब product एक “enterprise” tier जोड़ता है, तो किसी नए function की ज़रूरत नहीं है।
- **function अधिक सामान्य और अधिक उपयोगी हो जाता है।** Fowler नोट करते हैं कि यही सामान्यता आपको function को कहीं और लागू करने देती है।

मुख्य भेद यह है कि parameter क्या ले जाता है। Parameterize Function data के लिए है: संख्याएँ, strings, तिथियाँ, सीमाएँ। अगर जिस “parameter” को जोड़ने के लिए आप प्रलोभित हैं वह एक boolean या enum है जो तर्क के अलग blocks के बीच चुनता है, तो वह एक flag है, और यह function को बदतर बनाता है। वह मामला [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) का काम है, जो उलटी दिशा में जाता है और एक function को अलग करता है। परीक्षण यह है कि क्या body नए parameter पर branch करेगी। अगर body इसे उसी गणना में एक मान के रूप में उपयोग करती है, तो parameterize करें। अगर body कहती है `if (mode === ...)`, तो न करें।

## प्रक्रिया

Fowler के कदम, हर एक के बाद परीक्षणों के साथ।

1. **समान functions में से एक चुनें।** वह चुनें जिसका आकार सबसे सामान्य है, या बस पहला।
2. **भिन्न literals के लिए parameters जोड़ें**, [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके। हर parameter को एक नाम दें जो कहे कि इसका क्या मतलब है (`bottom`, `top`, `ratePerCall`), न कि यह कहाँ से आया।
3. **उस function के हर caller को update करें** ताकि वह उन literal मानों को पास करे जो इसमें पहले अंतर्निहित थे।
4. **परीक्षण करें।**
5. **body को बदलें ताकि यह literals के बजाय नए parameters का उपयोग करे।** हर एक के बाद परीक्षण करें।
6. **हर अन्य समान function के लिए, इसकी body (या इसके callers) को parameterized function की एक call से बदलें**, इसके literals पास करते हुए। हर एक के बाद परीक्षण करें। अगर एक मामला ठीक से फ़िट नहीं होता, तो parameterized function को समायोजित करें ताकि यह दोनों को संभाले, फिर जारी रखें।
7. **पुराने functions को inline करें** [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) के साथ एक बार वे केवल पतले wrappers हैं, जब तक उनके नाम अभी भी उपयोगी domain अर्थ नहीं रखते।

चरण 6 अक्सर प्रकट करता है कि “समान” functions किनारों को अलग तरह से संभालते हैं: एक `<` का उपयोग करता है, दूसरा `<=` का। तय करें कि कौन सा व्यवहार सही है, जो कोड जितना ही एक product निर्णय है, और वह निर्णय जानबूझकर करें।

## उदाहरण

**पहले।** एक usage-आधारित API product तीन tiers में bill करता है: एक महीने में पहली 10,000 calls मुफ़्त हैं, calls 10,001 से 100,000 की कीमत 0.2 cents प्रत्येक है, और इससे ऊपर कुछ भी 0.1 cents। billing कोड में प्रति tier एक function है।

```typescript
interface MonthlyUsage {
  accountId: string;
  apiCalls: number;
}

function freeTierCalls(usage: MonthlyUsage): number {
  return Math.min(usage.apiCalls, 10_000);
}

function standardTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 10_000 ? Math.min(usage.apiCalls, 100_000) - 10_000 : 0;
}

function volumeTierCalls(usage: MonthlyUsage): number {
  return usage.apiCalls > 100_000 ? usage.apiCalls - 100_000 : 0;
}

export function usageChargeMillicents(usage: MonthlyUsage): number {
  return standardTierCalls(usage) * 200 + volumeTierCalls(usage) * 100;
}
```

तीनों functions एक ही चीज़ की गणना करते हैं, “कितनी calls एक निचली और एक ऊपरी सीमा के बीच आती हैं”, तीन थोड़े अलग तरीकों से। free tier का कोई स्पष्ट निचला नहीं है, और volume tier का कोई ऊपरी बिल्कुल नहीं है।

**चरण 1 से 5।** `standardTierCalls` से शुरू करें, जिसमें निचला और ऊपरी दोनों हैं, इसलिए यह सबसे सामान्य है। parameters जोड़ें और literals बदलें।

```typescript
function callsInBand(usage: MonthlyUsage, bottom: number, top: number): number {
  return usage.apiCalls > bottom ? Math.min(usage.apiCalls, top) - bottom : 0;
}
```

**चरण 6।** अन्य दो को बदलें। free tier 0 से 10,000 तक का band है। volume tier 100,000 से अनंत तक का band है, और `Math.min(x, Infinity)` `x` है, इसलिए वही function काम करता है। free tier पर ध्यान दें: `bottom = 0` के साथ, शून्य calls वाले एक account को किसी भी तरह `0` मिलता है, इसलिए व्यवहार मेल खाता है।

```typescript
const freeCalls = callsInBand(usage, 0, 10_000);
const volumeCalls = callsInBand(usage, 100_000, Number.POSITIVE_INFINITY);
```

**बाद में।** एक band function के साथ, tiers कोड होना बंद कर देते हैं और data बन जाते हैं। यह अगले कदम को स्वाभाविक बनाता है: कीमत सूची को एक table के रूप में वर्णित करें।

```typescript
interface PriceBand {
  name: string;
  bottom: number;
  top: number;
  millicentsPerCall: number;
}

const API_PRICE_BANDS: readonly PriceBand[] = [
  { name: "free", bottom: 0, top: 10_000, millicentsPerCall: 0 },
  { name: "standard", bottom: 10_000, top: 100_000, millicentsPerCall: 200 },
  { name: "volume", bottom: 100_000, top: Number.POSITIVE_INFINITY, millicentsPerCall: 100 },
];

function callsInBand(calls: number, band: PriceBand): number {
  return calls > band.bottom ? Math.min(calls, band.top) - band.bottom : 0;
}

export function usageChargeMillicents(
  usage: MonthlyUsage,
  bands: readonly PriceBand[] = API_PRICE_BANDS,
): number {
  return bands.reduce((sum, band) => sum + callsInBand(usage.apiCalls, band) * band.millicentsPerCall, 0);
}

console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 8_000 })); // 0
console.log(usageChargeMillicents({ accountId: "acct_9", apiCalls: 150_000 })); // 23000000
```

उस अंतिम कदम में दो और चालें हुईं। तीन band parameters एक `PriceBand` record बन गए, जो [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) है, क्योंकि वे हमेशा एक साथ यात्रा करते हैं। और `callsInBand` अब पूरे usage record के बजाय call count लेता है, क्योंकि इसे कभी और कुछ नहीं चाहिए था। जब sales एक बड़े ग्राहक के लिए एक custom कीमत सूची पर बातचीत करता है, तो आप एक अलग array पास करते हैं; लिखने के लिए कोई नया कोड नहीं है।

### एक छोटा मामला

पाठ्यपुस्तक रूप और भी सरल है। दो functions:

```typescript
function applyStandardLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.015);
}
function applyEnterpriseLateFee(invoiceCents: number): number {
  return Math.round(invoiceCents * 1.01);
}
```

एक बन जाते हैं:

```typescript
function applyLateFee(invoiceCents: number, monthlyRate: number): number {
  return Math.round(invoiceCents * (1 + monthlyRate));
}

applyLateFee(12_000, 0.015); // 12180
```

अगर `0.015` अब कई call sites पर दिखता है, तो इसे [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/) के साथ एक नाम दें, या दर को अनुबंध पर ले जाएँ ताकि callers इसके लिए पूछें।

## कब उपयोग करें

- **जब दो या अधिक फ़ंक्शनों का एक ही तर्क है और वे केवल लिटरल मानों में भिन्न हैं।** यह मुख्य मामला है, और जितनी अधिक प्रतियाँ हैं, यह उतना ही मज़बूत है।
- **जब आप तीसरी प्रति लिखने वाले हैं।** [तीन का नियम](../तीन-का-नियम/) एक अच्छा ट्रिगर है: दो समान फ़ंक्शन सहन करें, तीसरे से पहले पैरामीटराइज़ करें।
- **जब भिन्न मान व्यावसायिक डेटा हैं जो बदलते रहेंगे।** कीमत बैंड, सीमाएँ, पुनः प्रयास सीमाएँ, और प्रतिशत पैरामीटर या कॉन्फ़िगरेशन में होने चाहिए, फ़ंक्शन नामों में नहीं।
- **जब एक बग सुधार को कई लगभग-समान फ़ंक्शनों पर लागू करना पड़ा।** यह प्रमाण है कि प्रतियाँ एक ही तर्क हैं।
- **जब आप भिन्नता को डेटा में ले जाना चाहते हैं।** पैरामीटराइज़ करना आमतौर पर फ़ंक्शनों के एक परिवार को एक टेबल में बदलने से पहले का कदम है, जैसा उदाहरण में।

## कब उपयोग न करें

- **जब parameter एक मान प्रदान करने के बजाय व्यवहार चुनेगा।** एक `boolean` या mode string जिस पर body branch करती है एक [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/) है। अलग functions रखें, या [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) का उपयोग करें।
- **जब समानता एक संयोग है।** दो functions जो आज संयोग से एक सूत्र साझा करते हैं लेकिन अलग business नियमों का प्रतिनिधित्व करते हैं (एक विलंब शुल्क और एक बिक्री कर) अलग हो जाएँगे। उन्हें मिलाना उन नियमों को जोड़ता है जिन्हें स्वतंत्र रूप से बदलना चाहिए। यह [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) की मुख्य ग़लत व्याख्या है, जो ज्ञान के बारे में है, text के बारे में नहीं।
- **जब नामित संस्करण call site पर स्पष्ट हैं।** `startOfQuarter(date)` `startOfPeriod(date, 3)` से बेहतर पढ़ सकता है। आप कार्यान्वयन को parameterize कर सकते हैं और नामित functions को पतले, अच्छे नाम वाले wrappers के रूप में रख सकते हैं।
- **जब parameter सूची लंबी हो जाती है।** अगर functions को एकीकृत करने के लिए पाँच नए parameters चाहिए, तो functions literals से अधिक में भिन्न हैं। आप एक configurable राक्षस बना रहे हैं। [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) देखें।
- **जब हर caller एक ही argument की गणना करेगा।** अगर parameter को किसी ऐसी चीज़ से निकाला जा सकता है जो function के पास पहले से है, तो इसके बजाय [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) का उपयोग करें और signature को छोटा रखें।

## उलटी रीफ़ैक्टरिंग

Fowler का दूसरा संस्करण एक सख़्त उलटा सूचीबद्ध नहीं करता। निकटतम चाल [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) है, जो एक function को कई स्पष्ट में विभाजित करती है। पहले संस्करण में इसके पूर्ववर्ती, Replace Parameter with Explicit Methods, ने Parameterize Method के समकक्ष की भूमिका निभाई। इसका उपयोग करें जब एक parameter एक ही तर्क को खिलाने के बजाय अलग तर्क चुनता निकला, या जब callers केवल दो या तीन निश्चित मान पास करते हैं जो नामों के हक़दार हैं।

## संबंधित पैटर्न

- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसे यह refactoring हटाती है।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): उलटी दिशा, उन parameters के लिए जो data प्रदान करने के बजाय व्यवहार चुनते हैं।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): नए parameters जोड़ने के लिए उपयोग किया जाने वाला यांत्रिक कदम।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): स्वाभाविक अनुवर्ती जब नए parameters एक साथ यात्रा करते हैं।
- [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/): एक parameter हटाता है जिसकी function स्वयं गणना कर सकता है।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): उन literal मानों को नाम देता है जिन्हें callers अब पास करते हैं।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): सिद्धांत, संयोगिक दोहराव को मिलाने के बारे में इसकी चेतावनी के साथ।
- [तीन का नियम](../तीन-का-नियम/): कब parameterize करें इसके लिए एक heuristic।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, एक tiered-charging उदाहरण सहित Parameterize Function प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Parameterize Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/parameterizeFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999। Parameterize Method और Replace Parameter with Explicit Methods प्रविष्टियाँ।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। दिखाता है कि समान methods के बीच दोहराव हटाना Template Method जैसे patterns की ओर कैसे ले जाता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। ज्ञान के बारे में एक सिद्धांत के रूप में Don't Repeat Yourself का मूल कथन।
- Sandi Metz, “The Wrong Abstraction”, sandimetz.com, 2016। केवल एक जैसा दिखने वाले कोड को मिलाने के बारे में एक व्यापक रूप से उद्धृत चेतावनी। <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Wikipedia, “Duplicate code”। <https://en.wikipedia.org/wiki/Duplicate_code>
