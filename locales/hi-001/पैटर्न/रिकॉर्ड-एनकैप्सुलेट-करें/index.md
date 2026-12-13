---
title: रिकॉर्ड एनकैप्सुलेट करें
slug: रिकॉर्ड-एनकैप्सुलेट-करें
category: refactorings
kind: refactoring
summary: एक सादे परिवर्तनशील record को जिसे कोड के कई भाग सीधे पढ़ते और लिखते हैं एक class से बदलें जो इसके data तक पहुँच को नियंत्रित करती है।
aliases:
  - रिकॉर्ड एनकैप्सुलेट करें
  - रिकॉर्ड को डेटा क्लास से बदलें
  - Encapsulate Record
  - Replace Record with Data Class
tags:
  - refactoring
  - encapsulation
  - mutable-data
  - classes
related:
  - वेरिएबल-एनकैप्सुलेट-करें
  - कलेक्शन-एनकैप्सुलेट-करें
  - परिवर्तनशील-डेटा
  - ग्लोबल-डेटा
  - डेटा-क्लास
  - सेटिंग-मेथड-हटाएँ
  - सूचना-छिपाना
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
---
# रिकॉर्ड एनकैप्सुलेट करें

## सारांश

Encapsulate Record एक सादे record, एक object literal या नामित fields वाले एक hash map, को एक class से बदलता है जो data की स्वामी है और इसे accessors और इरादा-प्रकट करने वाले methods के ज़रिए उजागर करती है। कोड जो पहले `account.seats = 12` लिखता था अब `account.addSeats(2)` को call करता है, और class तय करती है कि क्या अनुमत है। refactoring data के एक आकारहीन थैले को एक ऐसे स्थान में बदलती है जहाँ नियम रह सकते हैं और बदलावों पर नज़र रखी जा सकती है। Martin Fowler की *Refactoring* के पहले संस्करण में इसे Replace Record with Data Class कहा गया था; दूसरे संस्करण ने इसे [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) पर अध्याय में ले जाया।

## प्रेरणा

[records](https://en.wikipedia.org/wiki/Record_(computer_science)) लगभग हर भाषा में संबंधित data रखने का सबसे स्वाभाविक तरीका हैं। TypeScript में वे हर जगह हैं: parsed JSON, database पंक्तियाँ, configuration objects, Redux-शैली स्थिति। उस data के लिए जो एक बार बनाया और पढ़ा जाता है, सादे records ठीक हैं। परेशानी तब शुरू होती है जब एक record परिवर्तनशील और व्यापक रूप से साझा होता है।

एक सादा record अपने उपयोगकर्ताओं पर दो चीज़ें थोपता है जो एक object नहीं थोपता:

- **यह उजागर करता है कि data कैसे संग्रहीत है।** अगर एक subscription record `plan` और `seats` रखता है, तो हर client यह जानता है, और हर client जिसे मासिक कीमत चाहिए वह उन fields से इसकी गणना करता है। storage बदलें (मान लें, एक plan नाम के बजाय प्रति-seat कीमत रखें) और हर client टूट जाता है। एक object बिना यह कहे `monthlyPriceCents` प्रदान कर सकता है कि यह संग्रहीत है या गणना की गई। Bertrand Meyer ने इसे [Uniform Access Principle](https://martinfowler.com/bliki/UniformAccessPrinciple.html) कहा।
- **यह कहीं से भी किसी भी बदलाव की अनुमति देता है।** जब दस modules हर एक सीधे `seats` लिख सकते हैं, तो कोई “seats सक्रिय उपयोगकर्ताओं की संख्या से नीचे नहीं जा सकतीं” लागू नहीं कर सकता, और जब मान ग़लत है, तो कोई नहीं बता सकता कि किस module ने इसे लिखा। यह [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) smell है, और जब record एक module-स्तरीय variable में रहता है, तो [ग्लोबल डेटा](../ग्लोबल-डेटा/) smell भी।

दूसरे संस्करण में Fowler की प्राथमिकता परिवर्तनशील data के लिए objects और केवल अपरिवर्तनीय या स्थानीय data के लिए records है। एक object छिपा सकता है कि क्या संग्रहीत है, updates को validate कर सकता है, और आपको एक breakpoint set करने या logging जोड़ने के लिए एक अकेला स्थान देता है जब आपको पता लगाना हो कि एक मान किसने बदला।

Encapsulate Record [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) से निकटता से संबंधित है, जो केवल एक variable तक पहुँच को functions के पीछे लपेटता है। Encapsulate Record आगे जाता है और data को स्वयं एक object के अंदर रखता है। यह [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) से भी अलग है, जो collection fields की विशेष समस्या को संभालता है, जहाँ collection return करना callers को स्वामी की पीठ पीछे इसे बदलने देता है। आप अक्सर तीनों को एक साथ लागू करते हैं: variable को encapsulate करें, फिर वह record जिसे यह रखता है, फिर इसके अंदर कोई भी collections।

एक record को encapsulate करने का मतलब यह नहीं है कि आपके सिस्टम में हर record एक class होना चाहिए। एक सीमा पार करने वाला data, जैसे एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/), एक API response, या एक queue पर एक message, एक सादे, serializable आकार के रूप में बेहतर है। refactoring उन records के लिए है जिन्हें application रखता है और बदलता है।

## प्रक्रिया

1. **record रखने वाले variable पर [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) लागू करें।** इसे पढ़ने और update करने वाले functions को ऐसे नाम दें जिन्हें खोजना आसान हो (`getRawSubscription`), क्योंकि आप उन्हें अंत में हटा देंगे।
2. **variable की सामग्री को record लपेटने वाली एक सरल class से बदलें।** class को एक अस्थायी accessor दें जो कच्चा data return करता है, और encapsulating functions से इसका उपयोग करवाएँ, ताकि हर मौजूदा client अभी भी काम करे।
3. **परीक्षण चलाएँ।**
4. **नए functions प्रदान करें जो कच्चे record के बजाय object return करते हैं।**
5. **हर client को कच्चे record से object पर ले जाएँ**, एक-एक करके। जहाँ एक client एक field पढ़ता या लिखता है, class में एक accessor या एक इरादा-प्रकट करने वाला method जोड़ें। हर client के बाद परीक्षण चलाएँ।
6. **कच्चा-data accessor और खोजने योग्य कच्चे functions हटाएँ** जब कोई client उनका उपयोग नहीं करता।
7. **परीक्षण चलाएँ।**
8. **अगर fields स्वयं संरचनाएँ हैं तो पुनरावृत्ति करें।** nested records पर Encapsulate Record और arrays और maps पर [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) लागू करें।

एक बड़ी nested संरचना के लिए, जैसे पूरे codebase में उपयोग किया जाने वाला एक गहराई से nested JSON दस्तावेज़, Fowler पहले updates पर ध्यान केंद्रित करने का सुझाव देते हैं। पूरे दस्तावेज़ को एक class में लपेटें, इसे हर प्रकार के update के लिए methods दें, और हर write को उनके ज़रिए भेजें। reads के लिए, आप एक deep copy या एक केवल-पढ़ने वाला view return कर सकते हैं जब तक clients को उचित accessors पर नहीं ले जाया जाता। updates वहाँ हैं जहाँ जोखिम है।

## उदाहरण

एक software-as-a-service (SaaS) billing सर्विस वर्तमान ग्राहक की subscription को database से लोड किए गए एक module-स्तरीय variable में रखती है। कई modules इसे सीधे पढ़ते और बदलते हैं।

```typescript
export interface SubscriptionData {
  customerId: string;
  plan: "starter" | "team" | "enterprise";
  seats: number;
  billingEmail: string;
}

declare function loadSubscription(): Promise<SubscriptionData>;

export let subscription: SubscriptionData = await loadSubscription();

// seats-controller.ts
subscription.seats += requestedSeats;

// downgrade-job.ts
if (activeUsers < subscription.seats) subscription.seats = activeUsers;

// invoice.ts
const PRICE_PER_SEAT = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
const monthlyCents = subscription.seats * PRICE_PER_SEAT[subscription.plan];

// settings-form.ts
subscription.billingEmail = form.email; // no validation
```

कोई भी `seats` को शून्य या एक ऋणात्मक संख्या पर set कर सकता है, कीमत गणना केवल `invoice.ts` में मौजूद है, और सक्रिय उपयोगकर्ताओं के बारे में downgrade job का नियम कहीं और लागू नहीं होता।

**चरण 1: variable को encapsulate करें।** खोजने योग्य नाम उस कोड को चिह्नित करते हैं जिसे आप बाद में हटाएँगे।

```typescript
let subscription: SubscriptionData = await loadSubscription();

export function getRawSubscription(): SubscriptionData {
  return subscription;
}
```

**चरण 2: record को एक class में लपेटें**, एक अस्थायी कच्चे accessor के साथ ताकि हर client अभी भी काम करे।

```typescript
export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    this.#data = { ...data };
  }

  get rawData(): SubscriptionData {
    return this.#data; // temporary: removed in step 6
  }
}

let subscription = new Subscription(await loadSubscription());

export function getRawSubscription(): SubscriptionData {
  return subscription.rawData;
}

export function getSubscription(): Subscription {
  return subscription;
}
```

**चरण 4 से 7: clients को object पर ले जाएँ, फिर कच्ची पहुँच हटाएँ।** हर client को एक accessor या method मिलता है जो कहता है कि यह क्या चाहता है। class उन नियमों को इकट्ठा करती है जो clients के बीच बिखरे थे।

```typescript
const PRICE_PER_SEAT_CENTS = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
type Plan = keyof typeof PRICE_PER_SEAT_CENTS;

export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    if (!Number.isInteger(data.seats) || data.seats < 1) throw new RangeError("A subscription needs at least one seat");
    this.#data = { ...data };
  }

  get customerId(): string {
    return this.#data.customerId;
  }
  get plan(): Plan {
    return this.#data.plan;
  }
  get seats(): number {
    return this.#data.seats;
  }
  get billingEmail(): string {
    return this.#data.billingEmail;
  }
  set billingEmail(email: string) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Invalid billing email: ${email}`);
    this.#data.billingEmail = email;
  }

  get monthlyPriceCents(): number {
    return this.#data.seats * PRICE_PER_SEAT_CENTS[this.#data.plan];
  }

  addSeats(count: number): void {
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Cannot add ${count} seats`);
    this.#data.seats += count;
  }

  shrinkToActiveUsers(activeUsers: number): void {
    this.#data.seats = Math.max(activeUsers, 1);
  }

  changePlan(plan: Plan): void {
    this.#data.plan = plan;
  }

  toJSON(): SubscriptionData {
    return { ...this.#data };
  }
}
```

clients अब कहते हैं कि उनका क्या मतलब है:

```typescript
const sub = getSubscription();

sub.addSeats(requestedSeats); // seats-controller.ts
if (activeUsers < sub.seats) sub.shrinkToActiveUsers(activeUsers); // downgrade-job.ts
const monthlyCents = sub.monthlyPriceCents; // invoice.ts
sub.billingEmail = form.email; // settings-form.ts, now validated

await saveSubscription(sub.toJSON());
```

इस उदाहरण में कुछ विकल्प इंगित करने लायक हैं। constructor आने वाले record की प्रतिलिपि बनाता है, ताकि loader एक संदर्भ न रख सके और इसे class की पीठ पीछे mutate न कर सके। `monthlyPriceCents` एक गणना किया गया getter है: clients नहीं बता सकते कि यह संग्रहीत है, इसलिए आप बाद में इसे cache कर सकते हैं या उन्हें छुए बिना एक तय कीमत संग्रहीत कर सकते हैं। `billingEmail` एक setter रखता है क्योंकि validation के साथ एक सादा assignment वह सब है जिसकी उस field को ज़रूरत है; `seats` नहीं, क्योंकि seats में हर बदलाव का एक business अर्थ है और एक नामित method का हक़दार है। और `toJSON` एक प्रति return करता है, ताकि persistence कोड object के आंतरिक भागों तक write पहुँच प्राप्त किए बिना सादा data प्राप्त करे।

## कब उपयोग करें

- **जब एक परिवर्तनशील रिकॉर्ड कई मॉड्यूल में साझा होता है।** जितने अधिक स्थान इसे लिख सकते हैं, एक अकेले स्वामी से आप उतना अधिक प्राप्त करते हैं।
- **जब आपको अपडेट पर नियम लागू करने की ज़रूरत हो।** न्यूनतम मान, मान्य फ़ॉर्मेट, या “यह फ़ील्ड केवल उसके साथ बदल सकता है” को एक द्वारपाल चाहिए।
- **जब क्लाइंट कच्चे फ़ील्ड से व्युत्पन्न मानों की गणना करते हैं।** व्युत्पत्ति को ऑब्जेक्ट पर ले जाना छिपाता है कि यह संग्रहीत है या गणना की गई।
- **जब आप इस बारे में एक बग खोज रहे हैं कि एक मान किसने बदला।** राइट को मेथड के ज़रिए भेजना आपको लॉग करने, एसर्ट करने, या एक ब्रेकपॉइंट सेट करने के लिए एक स्थान देता है।
- **डेटा कैसे संग्रहीत है यह बदलने से पहले।** पहले एनकैप्सुलेट करें, और स्टोरेज बदलाव केवल क्लास को छूता है।

## कब उपयोग न करें

- **जब record अपरिवर्तनीय है।** एक frozen या readonly record जिसे कोई update नहीं करता उसके पास रक्षा करने के लिए कुछ नहीं है। readonly types और कुछ functions पर्याप्त हैं।
- **जब record एक सीमा आकार है।** API request और response bodies, एक mapper में जाती database पंक्तियाँ, और एक queue पर messages सादे और serializable रहने चाहिए। उस domain object को encapsulate करें जिस पर वे map होते हैं, wire format को नहीं।
- **जब record एक function या module के लिए स्थानीय है।** अगर एक छोटा module इसे बनाता, बदलता, और त्यागता है, तो एक class नियंत्रण जोड़े बिना औपचारिकता जोड़ती है।
- **जब आप केवल हर field के लिए एक getter और एक setter जोड़ेंगे।** यह कौन क्या कर सकता है बदले बिना syntax बदलता है। आपने एक [डेटा क्लास](../डेटा-क्लास/) बनाई है। या तो अर्थपूर्ण methods जोड़ने और [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) के साथ setters हटाने के लिए आगे बढ़ें, या पुनर्विचार करें।
- **जब framework data का स्वामी है।** एक reactive store या एक object-relational mapper द्वारा प्रबंधित स्थिति के अक्सर updates के लिए अपने नियम होते हैं। इसे एक class में लपेटना framework की बदलाव tracking से लड़ सकता है।

## संबंधित पैटर्न

- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): पहला कदम; यह record स्वयं लपेटे जाने से पहले variable तक पहुँच को नियंत्रित करता है।
- [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/): record के अंदर collection fields के लिए अनुवर्ती, जिन्हें अपनी सुरक्षा चाहिए।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह smell जिसे यह refactoring सबसे सीधे संबोधित करती है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): एक module-स्तरीय variable में एक व्यापक रूप से साझा record global data है; इसे encapsulate करना इसे वश में करने का पहला कदम है।
- [डेटा क्लास](../डेटा-क्लास/): वह smell जो आपको मिलती है अगर आप accessors जोड़ने के बाद रुक जाते हैं; काम पूरा करने के लिए व्यवहार अंदर ले जाएँ।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): उन setters को हटाता है जिन्हें नई class को उजागर करने की ज़रूरत नहीं है।
- [सूचना छिपाना](../सूचना-छिपाना/): यह छिपाने के पीछे का सिद्धांत कि एक मान संग्रहीत है या गणना किया गया।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): वह मामला जहाँ एक सादा record सही design है, सिस्टम सीमाओं पर।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Encapsulate Record के साथ खुलता है, nested records के उपचार सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Encapsulate Record”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/encapsulateRecord.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Record with Data Class प्रविष्टि।
- Martin Fowler, “UniformAccessPrinciple”, martinfowler.com। clients को यह जानने की ज़रूरत क्यों नहीं होनी चाहिए कि एक मान संग्रहीत है या गणना किया गया। <https://martinfowler.com/bliki/UniformAccessPrinciple.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Uniform Access Principle का स्रोत।
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। information hiding पर आधारभूत paper। <https://doi.org/10.1145/361598.361623>
- TypeScript Handbook, “Classes”, accessors और ECMAScript private fields को कवर करता है। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, “Private elements”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
