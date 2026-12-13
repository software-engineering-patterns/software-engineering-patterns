---
title: कमांड को फ़ंक्शन से बदलें
slug: कमांड-को-फ़ंक्शन-से-बदलें
category: refactorings
kind: refactoring
summary: एक command object को जो एक गणना चलाने से अधिक कुछ नहीं करता वापस एक सादे function में बदलें, ताकि callers एक ऐसे object की कीमत चुकाना बंद करें जिसकी उन्हें कभी ज़रूरत नहीं थी।
aliases:
  - कमांड को फ़ंक्शन से बदलें
  - Replace Command with Function
tags:
  - refactoring
  - functions
  - simplification
  - command
related:
  - फ़ंक्शन-को-कमांड-से-बदलें
  - कमांड
  - फ़ंक्शन-इनलाइन-करें
  - फ़ंक्शन-निकालें
  - आलसी-एलिमेंट
  - अनुमानित-सामान्यता
  - प्योर-फ़ंक्शन
  - क्लोज़र
---
# कमांड को फ़ंक्शन से बदलें

## सारांश

Replace Command with Function एक command object लेता है, एक class जिसका पूरा काम कुछ inputs के साथ बनाया जाना और फिर एक `execute` या `run` method के ज़रिए चलाया जाना है, और इसे वापस एक सामान्य function में बदलता है। आप व्यवहार रखते हैं और औपचारिकता खोते हैं: कोई constructor नहीं, local variables के स्थान पर खड़े कोई fields नहीं, कोई दो-चरण “बनाएँ फिर call करें” नहीं। यह [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) का उलटा है, और Martin Fowler ने इसे *Refactoring* के दूसरे संस्करण में जोड़ा क्योंकि वे commands जो कभी अपनी कीमत वसूलते थे अक्सर ऐसा करना बंद कर देते हैं।

## प्रेरणा

एक command object एक object में लिपटा एक function है। Gang of Four पुस्तक से [कमांड](../कमांड/) pattern उस wrapper को वास्तविक शक्तियाँ देता है: आप इसे queue कर सकते हैं, log कर सकते हैं, undo कर सकते हैं, इसे चलाने का निर्णय लेने से पहले इधर-उधर पास कर सकते हैं, या execution से पहले अतिरिक्त setter methods के साथ इसे चरणों में बना सकते हैं। Fowler का अपना Replace Function with Command एक और, अधिक विनम्र उपयोग का वर्णन करता है: जब एक लंबे function में कई local variables आपस में उलझे होते हैं, तो उन locals को एक command object के fields में बदलना function को [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ अलग करना कहीं आसान बनाता है।

उन सभी शक्तियों की कुछ लागत है। एक command का उपयोग करने के लिए, एक पाठक को एक class, एक constructor, fields का एक set, और एक परंपरा समझनी होगी कि `execute` को निर्माण के बाद ठीक एक बार call करना होगा। एक caller `new PayrollCalculator(employee, period).execute()` लिखता है जहाँ `calculatePay(employee, period)` वही बात कहता। परीक्षण एक object केवल इसे फेंकने के लिए बनाते हैं। “find all references” जैसे tools व्यवहार के बजाय class पर पहुँचते हैं।

जब command की अतिरिक्त शक्तियों में से कोई भी उपयोग में नहीं है, तो वह लागत कुछ नहीं ख़रीदती। आप वहाँ पहुँचने के विशिष्ट तरीके:

- **उलझन सुलझ गई।** आपने एक लंबे function को एक command में बदला ताकि आप इसे विभाजित कर सकें। अब टुकड़े छोटे, स्पष्ट private methods हैं जो arguments लेते हैं, और fields कोई मूल्य नहीं जोड़ते।
- **features कभी नहीं आए।** किसी ने undo, एक job queue, या एक strategy के [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) की प्रत्याशा में command बनाया, और इनमें से कुछ भी कभी जोड़ा नहीं गया। यह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **एक framework आदत घुस आई।** एक command bus के आसपास, या first-class functions की कमी वाली भाषाओं के आसपास बढ़े codebases आदत से हर operation को एक class में लपेटते हैं। TypeScript में, [functions first-class मान हैं](https://en.wikipedia.org/wiki/First-class_function): आप उन्हें पास कर सकते हैं, संग्रहीत कर सकते हैं, और एक class का आविष्कार किए बिना एक [क्लोज़र](../क्लोज़र/) के साथ state पर बंद कर सकते हैं।
- **command एक [आलसी एलिमेंट](../आलसी-एलिमेंट/) है।** इसे एक या दो स्थानों से call किया जाता है, हमेशा एक ही पंक्ति पर construct-then-execute के रूप में।

Fowler का मार्गदर्शन सरल है: अगर function बहुत जटिल नहीं है, तो एक command अपनी कीमत से अधिक परेशानी है, और आपको इसे वापस एक नियमित function में बदलना चाहिए। पूछने का प्रश्न यह है कि क्या codebase में कुछ भी command को एक विलंबित function call के बजाय एक object के रूप में मानता है। अगर कुछ नहीं, तो इसे समेटें।

## प्रक्रिया

ये Fowler द्वारा दिए गए कदम हैं, TypeScript के लिए विस्तारित। हर एक के बाद परीक्षणों को हरा रखें।

1. **निर्माण और call पर एक साथ [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें।** एक function बनाएँ जो command बनाता है और तुरंत इसके execute method को call करता है। इसका नाम उसके अनुसार रखें जिसकी command गणना करता है। यह function नया public entry point बन जाता है।
2. **हर caller को नए function पर पुनर्निर्देशित करें।** हर `new CommandName(` और हर उस स्थान को खोजें जहाँ class संदर्भित है। `strict` चालू के साथ TypeScript में, class को अस्थायी रूप से non-exported बनाना compiler को पिछड़ों को सूचीबद्ध करने देने का एक तेज़ तरीका है।
3. **उन helper methods को inline करें जिन्हें execute method call करता है।** हर private method के लिए जिसका execute (या कोई अन्य helper) उपयोग करता है, execute method में [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) लागू करें, या एक helper को एक अलग module-स्तरीय function के रूप में छोड़ दें अगर इसका एक अच्छा नाम है और यह वास्तव में अपने आप खड़ा है। किसी भी तरह, command के methods को `this` पर निर्भर होना बंद करना चाहिए।
4. **हर field को एक local variable या एक parameter में बदलें।** वे fields जिन्हें constructor ने arguments से set किया execute method के parameters बन जाते हैं। वे fields जिनकी execute गणना करता है local `const` घोषणाएँ बन जाते हैं, आदर्श रूप से वहाँ घोषित जहाँ वे पहली बार assign होते हैं। एक समय में एक field बदलें और परीक्षण चलाएँ।
5. **constructor के arguments को execute में ले जाएँ और execute को wrapper function में inline करें।** चरण 1 का wrapper अब पूरी गणना रखता है।
6. **command class हटाएँ।** आख़िरी बार परीक्षण चलाएँ और commit करें।

अगर चरण 4 दिखाता है कि एक field कई helpers द्वारा पढ़ा जाता है और केवल एक स्थान पर assign होता है, तो यह ठीक है: इसे एक argument के रूप में पास करें। अगर कई fields हर जगह पढ़े जाते हैं, तो विचार करें कि क्या गणना आख़िरकार वास्तव में एक सुसंगत object है; “कब उपयोग न करें” खंड देखें।

## उदाहरण

एक payroll सर्विस में एक command है जो एक pay अवधि में एक कर्मचारी के लिए सकल वेतन की गणना करता है। इसने जीवन तब शुरू किया जब गणना एक 150-पंक्ति function थी, और किसी ने इसे संभालने योग्य बनाने के लिए Replace Function with Command का उपयोग किया। तब से गणना सरल हो गई है, लेकिन class बनी हुई है।

```typescript
interface Employee {
  id: string;
  hourlyRateCents: number;
  isExempt: boolean;
  unionContract: boolean;
}

interface TimeEntry {
  date: string; // ISO date
  hours: number;
}

interface PayPeriod {
  start: string;
  end: string;
  entries: TimeEntry[];
}

const OVERTIME_THRESHOLD_HOURS = 40;
const OVERTIME_MULTIPLIER = 1.5;
const DOUBLE_TIME_AFTER_OVERTIME_HOURS = 12; // union contract rule

export class GrossPayCalculator {
  private totalHours = 0;
  private overtimeHours = 0;

  constructor(
    private readonly employee: Employee,
    private readonly period: PayPeriod,
  ) {}

  execute(): number {
    this.totalHours = this.period.entries.reduce((sum, e) => sum + e.hours, 0);
    this.overtimeHours = this.computeOvertimeHours();
    return this.basePay() + this.overtimePay();
  }

  private computeOvertimeHours(): number {
    if (this.employee.isExempt) return 0;
    return Math.max(0, this.totalHours - OVERTIME_THRESHOLD_HOURS);
  }

  private basePay(): number {
    const regularHours = this.totalHours - this.overtimeHours;
    return Math.round(regularHours * this.employee.hourlyRateCents);
  }

  private overtimePay(): number {
    const doubleTime = this.employee.unionContract &&
      this.overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
    const multiplier = doubleTime ? 2 : OVERTIME_MULTIPLIER;
    return Math.round(this.overtimeHours * this.employee.hourlyRateCents * multiplier);
  }
}

// Usage, in two places in the payroll run
const gross = new GrossPayCalculator(employee, period).execute();
```

कुछ भी इस command को queue, log, retry, या undo नहीं करता। हर caller इसे बनाता है और उसी पंक्ति पर चलाता है। fields `totalHours` और `overtimeHours` भेष में अस्थायी variables हैं: वे `execute` में assign होते हैं और helpers द्वारा पढ़े जाते हैं, जिसका मतलब है कि helpers केवल तभी काम करते हैं जब आप उन्हें सही क्रम में call करते हैं। वह छिपा क्रम एक [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/) smell है।

**चरण 1: निर्माण और call को लपेटें।**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  return new GrossPayCalculator(employee, period).execute();
}
```

**चरण 2: callers को पुनर्निर्देशित करें।** दोनों call sites `grossPay(employee, period)` बन जाती हैं, और class अपना `export` खो देती है। compiler अब पुष्टि करता है कि module के बाहर कुछ भी इसे नहीं छूता।

**चरण 3 और 4: helpers को `this` से स्वतंत्र बनाएँ।** सब कुछ inline करने के बजाय, overtime नियमों के अच्छे नाम हैं और उन्हें module-स्तरीय functions के रूप में रखने लायक है। हर एक को उन मानों को parameters के रूप में मिलता है जिनकी इसे ज़रूरत है, और दो परिवर्तनशील fields local constants बन जाते हैं।

```typescript
function overtimeHoursFor(employee: Employee, totalHours: number): number {
  if (employee.isExempt) return 0;
  return Math.max(0, totalHours - OVERTIME_THRESHOLD_HOURS);
}

function overtimeMultiplierFor(employee: Employee, overtimeHours: number): number {
  const doubleTime = employee.unionContract && overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
  return doubleTime ? 2 : OVERTIME_MULTIPLIER;
}
```

**चरण 5 और 6: execute को wrapper में inline करें और class हटाएँ।**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  const totalHours = period.entries.reduce((sum, e) => sum + e.hours, 0);
  const overtimeHours = overtimeHoursFor(employee, totalHours);
  const regularHours = totalHours - overtimeHours;

  const basePay = Math.round(regularHours * employee.hourlyRateCents);
  const overtimePay = Math.round(
    overtimeHours * employee.hourlyRateCents * overtimeMultiplierFor(employee, overtimeHours),
  );
  return basePay + overtimePay;
}

// Usage
const gross = grossPay(employee, period);

// And it composes like any other function
const payroll = employees.map((e) => ({ id: e.id, grossCents: grossPay(e, periodFor(e)) }));
```

परिणाम छोटा है, और अधिक महत्वपूर्ण रूप से data प्रवाह दृश्य है। आप देख सकते हैं कि `overtimeHours` `totalHours` पर निर्भर करता है क्योंकि इसकी गणना ऊपर की पंक्ति पर इससे होती है, बजाय इसके कि एक method संयोग से दूसरे के पढ़ने से पहले एक field assign करता है। function एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) है, इसलिए परीक्षण एक-पंक्ति हैं, और `grossPay` सीधे `map` में फ़िट होता है, जो command ने एक arrow wrapper के बिना कभी नहीं किया।

## कब उपयोग करें

- **जब हर कॉलर कमांड बनाता है और इसे तुरंत निष्पादित करता है।** दो-चरण कॉल सबसे स्पष्ट संकेत है कि ऑब्जेक्ट पोशाक में एक फ़ंक्शन है।
- **जब कमांड में कोई अनडू, कतार, लॉगिंग, पुनः प्रयास, या विलंबित निष्पादन नहीं है।** [कमांड](../कमांड/) पैटर्न के कारणों में से कोई भी मौजूद नहीं है।
- **जब कमांड का मूल कारण चला गया है।** आपने इसे एक उलझे फ़ंक्शन को तोड़ने के लिए प्रस्तुत किया, और उलझन चली गई; शेष हेल्पर पैरामीटर ले सकते हैं।
- **जब फ़ील्ड वास्तव में अस्थायी हैं।** एक्ज़ीक्यूट में असाइन और प्राइवेट हेल्पर्स द्वारा पढ़े गए फ़ील्ड ऑपरेशनों के क्रम को छिपाते हैं। लोकल कॉन्स्टेंट इसे स्पष्ट बनाते हैं।
- **जब आप व्यवहार को कंपोज़ करना या इधर-उधर पास करना चाहते हैं।** एक फ़ंक्शन सीधे मैप, एक पाइपलाइन, या एक [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) में जा सकता है; एक कमांड को एक रैपर की ज़रूरत है।
- **जब क्लास केवल एक आदत या एक फ़्रेमवर्क परंपरा के कारण मौजूद है जिसे आपने तब से छोड़ दिया है।** उदाहरण के लिए, एक कमांड बस से दूर जाने के बाद, एक अकेले मेथड वाली बची हैंडलर क्लासेस अच्छे उम्मीदवार हैं।

## कब उपयोग न करें

- **जब कुछ command को एक object के रूप में मानता है।** अगर commands एक undo stack में संग्रहीत हैं, एक job queue में serialized हैं, एक scheduler द्वारा retry किए जाते हैं, या audit records के रूप में log किए जाते हैं, तो object पहचान और इसके fields में data ही बिंदु है। class रखें।
- **जब callers command को चरणों में configure करते हैं।** Fowler नोट करते हैं कि एक command execution से पहले options set करने के लिए अतिरिक्त methods प्रदान कर सकता है, जो कई वैकल्पिक parameters वाले operations के अनुकूल है। अगर callers वास्तव में इसे कई कथनों में बनाते हैं, तो एक सादे function को एक बड़े options object या कई variants की ज़रूरत होगी। समेटने से पहले इसे [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) के विरुद्ध तौलें।
- **जब command अभी भी जटिल है।** अगर execute एक दर्जन helpers को call करता है जो कई मध्यवर्ती मान साझा करते हैं, तो हर field को एक parameter में बदलना हर helper पर एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) उत्पन्न करता है। पहले सरलीकरण पूरा करें, या स्वीकार करें कि command अभी के लिए सही आकार है।
- **जब command एक प्रकाशित interface का भाग है।** library उपयोगकर्ता या plugins इसे बना सकते हैं, subclass कर सकते हैं, या इसके type पर निर्भर हो सकते हैं। इसे हटाना एक breaking बदलाव है जिसे [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) शैली migration की ज़रूरत है: function जोड़ें, class को deprecate करें, बाद में इसे हटाएँ।
- **जब यह polymorphism के लिए एक साझा interface लागू करता है।** अगर एक दर्जन pricing नियम सभी `PricingRule.apply()` लागू करते हैं और run time पर चुने जाते हैं, तो हर एक एक आलसी command के बजाय एक [स्ट्रैटेजी](../स्ट्रैटेजी/) है। आप हर एक को उसी signature के एक function से बदल सकते हैं, जो TypeScript में अक्सर अच्छा है, लेकिन यह एक व्यापक design बदलाव है, यह refactoring नहीं।

## उलटी रीफ़ैक्टरिंग

[फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) दूसरी तरफ़ जाता है। इसका उपयोग करें जब एक function लंबा है और इसके local variables Extract Function को दर्दनाक बनाते हैं, या जब आपको वास्तव में command की क्षमताओं की ज़रूरत है: undo, विलंबित execution, चरणबद्ध configuration, या एक queue के लिए एक समान interface। दोनों को क्रम में लागू करना सामान्य है: एक function को इसे अलग करने के लिए एक command में बदलें, फिर एक बार टुकड़े छोटे हैं और स्पष्ट arguments लेते हैं, command को वापस एक function में बदलें। Fowler ठीक इस round trip को जोड़ी के एक वैध उपयोग के रूप में प्रस्तुत करते हैं।

## संबंधित पैटर्न

- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): उलटा; एक function को एक object में लपेटें जब आपको object की शक्तियों की ज़रूरत हो।
- [कमांड](../कमांड/): वह design pattern जिसके लाभ एक command रखने को उचित ठहराते हैं; अगर कोई लागू नहीं होता, तो यह refactoring इसे हटाती है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): प्रक्रिया के दौरान command के helpers को वापस एक body में मोड़ने के लिए उपयोग किया जाता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): नया entry point बनाने के लिए पहले कदम में उपयोग किया जाता है, और बाद में परिणामी function के टुकड़ों को नाम देने के लिए।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): वह code smell जो एक कुछ-न-करने वाली command class प्रदर्शित करती है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): लचीलेपन के लिए बनाए गए commands के पीछे की smell जो कभी नहीं आया।
- [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/): fields जो केवल execute के दौरान मान रखते हैं अस्थायी हैं, और यहाँ locals बन जाते हैं।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): सामान्य अंतिम state, परीक्षण और compose करने में आसान।
- [क्लोज़र](../क्लोज़र/): एक class के बिना विलंबित execution के लिए state कैप्चर करने का TypeScript-मूल तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Replace Function with Command और Replace Command with Function को एक जोड़ी के रूप में प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Command with Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceCommandWithFunction.html>
- Martin Fowler, “Replace Function with Command”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। मूल Command pattern, undo, queueing, और logging को इसके प्रेरक उपयोगों के रूप में।
- Peter Norvig, “Design Patterns in Dynamic Languages”, 1996। तर्क देता है कि कई Gang of Four patterns, उनमें Command, first-class functions के साथ सरल या अदृश्य हो जाते हैं। <https://norvig.com/design-patterns/>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। Method Object, वही “function as an object” चाल, और यह कब फ़ायदेमंद होती है इस पर चर्चा करता है।
- Wikipedia, “Command pattern”। <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, “Function object”। <https://en.wikipedia.org/wiki/Function_object>
