---
title: फ़ंक्शन को क्लास में मिलाएँ
slug: फ़ंक्शन-को-क्लास-में-मिलाएँ
category: refactorings
kind: refactoring
summary: जब कई functions data के एक ही समूह पर काम करते हैं, तो data और उन functions को एक class में इकट्ठा करें ताकि साझा तर्क का एक अकेला घर हो।
aliases:
  - फ़ंक्शनों को क्लास में मिलाएँ
  - Combine Functions into Class
tags:
  - refactoring
  - classes
  - cohesion
  - encapsulation
related:
  - फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - फ़ंक्शन-स्थानांतरित-करें
  - क्लास-निकालें
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - फ़ीचर-एनवी
  - एनीमिक-डोमेन-मॉडल
  - डुप्लिकेट-कोड
---
# फ़ंक्शन को क्लास में मिलाएँ

## सारांश

Combine Functions into Class functions का एक समूह खोजता है जो सभी एक ही data पर काम करते हैं, आमतौर पर क्योंकि वे सभी एक ही record को अपने पहले argument के रूप में लेते हैं, और उन्हें, उस data के साथ, एक class में ले जाता है। callers तब कच्चे data को free functions तक इधर-उधर पास करने के बजाय object से वह माँगते हैं जिसकी उन्हें ज़रूरत है। class साझा तर्क को एक घर देती है, दोहराए arguments हटाती है, और गुच्छे को एक अवधारणा के रूप में दृश्य बनाती है। इसे Martin Fowler की *Refactoring* के दूसरे संस्करण में catalog में जोड़ा गया था।

## प्रेरणा

classes वह मूल तरीका हैं जिससे object-oriented भाषाएँ data को उस पर operations के साथ बंडल करती हैं। जब आप functions का एक set देखते हैं जो बार-बार एक ही record में पहुँचते हैं, तो आप एक class देख रहे हैं जो अभी लिखी नहीं गई। विशिष्ट संकेत:

- कई functions एक ही object, या मानों की एक ही मुट्ठी, को अपने पहले parameter के रूप में लेते हैं।
- वही व्युत्पन्न मान एक से अधिक module में गणना किया जाता है: “base charge”, “overtime hours”, “available stock”। कभी-कभी एक ही सूत्र के साथ, कभी-कभी सूक्ष्म रूप से अलग वालों के साथ।
- किसी ने पहले से उन गणनाओं में से एक के लिए एक helper निकाला है, लेकिन यह एक utility file में रहता है जिसके बारे में आधे callers नहीं जानते।

Fowler की प्रेरणा आंशिक रूप से दोहराव हटाने के बारे में और आंशिक रूप से संचार के बारे में है। functions को एक class पर रखना उन्हें data का एक साझा संदर्भ देता है, ताकि आप हर call से दोहराया argument हटा सकें। यह अन्य developers को उस data के बारे में तर्क खोजने, और जोड़ने, के लिए एक स्पष्ट स्थान भी देता है। यह अपने सबसे व्यावहारिक रूप में [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) है।

एक दूसरा, शांत लाभ है। एक बार data एक object के अंदर रहता है, object नियंत्रित करता है कि इसे कैसे पढ़ा और बदला जाता है। यह Fowler के encapsulation अध्याय में refactorings के लिए द्वार खोलता है, और इसका मतलब है कि एक व्युत्पन्न मान कभी पुराना नहीं हो सकता: हर बार जब आप पूछते हैं तो इसकी गणना वर्तमान स्थिति से होती है।

### क्लास या ट्रांसफ़ॉर्म?

catalog उसी smell के लिए एक विकल्प प्रदान करता है: [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/)। एक transform कच्चा record लेता है और fields के रूप में जोड़े गए सभी व्युत्पन्न मानों के साथ एक नया record return करता है। दोनों refactorings वही दोहराव समस्या हल करती हैं, और उनके बीच चुनने के लिए Fowler का नियम mutation के बारे में है:

- अगर source data कोड में कहीं भी **update** होता है, तो एक class का उपयोग करें। एक transform एक क्षण में व्युत्पन्न मानों की प्रतिलिपि बनाता है; अगर कोई बाद में source बदलता है, तो प्रतियाँ ग़लत हैं। एक class वर्तमान स्थिति से पुनः गणना करती है।
- अगर data आने के बाद **केवल-पढ़ने** योग्य है, और आप इसे ज़्यादातर templates, serializers, या अन्य pipelines में पास करते हैं जो सादे data की अपेक्षा करते हैं, तो एक transform अच्छी तरह फ़िट होता है और data को एक सादे मान के रूप में रखता है।

चुनाव codebase की शैली का भी पालन करता है। एक टीम जो अपरिवर्तनीय records और functional pipelines पर झुकती है transforms को अधिक स्वाभाविक पाएगी; एक समृद्ध domain model वाली टीम classes पसंद करेगी।

## प्रक्रिया

1. **साझा data को encapsulate करें।** functions के साझा record पर [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) लागू करें, ताकि नई class इसे लपेटे। अगर data अभी समूहित नहीं है (functions ढीले मान लेते हैं), तो पहले [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) का उपयोग करें।
2. **record का उपयोग करने वाले हर function को class में ले जाएँ** [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के साथ। जो parameter record ले जाता था वह ग़ायब हो जाता है, क्योंकि function अब इसे `this` से पढ़ता है। अन्य parameters रहते हैं।
3. **इन functions के बाहर data में हेरफेर करने वाले तर्क को खोजें।** callers जो record से inline कुछ गणना करते हैं उम्मीदवार हैं: उस तर्क पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/), फिर इसे भी class में ले जाएँ।
4. **हर चाल के बाद परीक्षण चलाएँ।** हर चाल छोटी और स्वतंत्र है, इसलिए एक विफल परीक्षण सीधे अंतिम बदलाव की ओर इशारा करता है।

अगर कई callers हैं तो उन्हें migrate करते समय पुराने free functions को पतले delegates के रूप में छोड़ें, फिर [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) के साथ delegates हटाएँ।

## उदाहरण

एक staffing कंपनी एक time-tracking सर्विस से shift records import करती है। सिस्टम के तीन अलग भाग उनका उपयोग करते हैं: payroll export, manager dashboard, और tax withholding module। हर एक अपने आप वेतन की गणना करता है।

```typescript
// Shape of the data as it comes from the time-tracking API.
export interface ShiftRecord {
  employeeId: string;
  date: string; // ISO date, e.g. "2026-11-26"
  hoursWorked: number;
  hourlyRateCents: number;
  publicHoliday: boolean;
}

// payroll-export.ts
export function grossPayCents(shift: ShiftRecord): number {
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  const multiplier = shift.publicHoliday ? 2 : 1;
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents * multiplier);
}

// manager-dashboard.ts
export function overtimeHours(shift: ShiftRecord): number {
  return shift.hoursWorked > 8 ? shift.hoursWorked - 8 : 0;
}

// tax-withholding.ts
export function taxablePayCents(shift: ShiftRecord): number {
  // Holiday premium above base pay is untaxed under the company's (fictional) agreement.
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents);
}
```

8-घंटे की सीमा और 1.5 overtime गुणक तीन files में दिखते हैं। जब कंपनी एक 7.5-घंटे के दिन पर बातचीत करती है, तो कोई उनमें से दो को update करेगा।

**चरण 1: record को encapsulate करें।** record रखने वाली एक class बनाएँ। मूल data को private रखें और callers द्वारा उपयोग किए जाने वाले fields के लिए read accessors उजागर करें।

```typescript
export class Shift {
  readonly #record: ShiftRecord;

  constructor(record: ShiftRecord) {
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }
  get hourlyRateCents(): number {
    return this.#record.hourlyRateCents;
  }
  get publicHoliday(): boolean {
    return this.#record.publicHoliday;
  }
}
```

**चरण 2: functions को अंदर ले जाएँ।** सबसे सरल, `overtimeHours`, से शुरू करें, फिर साझा “regular plus overtime” गणना को जैसे ही यह प्रकट होती है निकालें, और दो वेतन functions को इसके ऊपर ले जाएँ।

```typescript
const STANDARD_DAY_HOURS = 8;
const OVERTIME_MULTIPLIER = 1.5;
const HOLIDAY_MULTIPLIER = 2;

export class Shift {
  #record: ShiftRecord; // no longer readonly: correctHours replaces it

  constructor(record: ShiftRecord) {
    if (record.hoursWorked < 0 || record.hoursWorked > 24) {
      throw new RangeError(`Invalid hoursWorked ${record.hoursWorked} for ${record.employeeId}`);
    }
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }

  get regularHours(): number {
    return Math.min(this.hoursWorked, STANDARD_DAY_HOURS);
  }

  get overtimeHours(): number {
    return Math.max(this.hoursWorked - STANDARD_DAY_HOURS, 0);
  }

  get basePayCents(): number {
    const weightedHours = this.regularHours + this.overtimeHours * OVERTIME_MULTIPLIER;
    return Math.round(weightedHours * this.#record.hourlyRateCents);
  }

  get grossPayCents(): number {
    return this.#record.publicHoliday ? this.basePayCents * HOLIDAY_MULTIPLIER : this.basePayCents;
  }

  get taxablePayCents(): number {
    return this.basePayCents;
  }

  correctHours(hoursWorked: number, reason: string): void {
    if (reason.trim() === "") throw new Error("A correction needs a reason");
    this.#record = { ...this.#record, hoursWorked };
  }
}
```

ध्यान दें कि `correctHours` आने पर `#record` ने अपना `readonly` modifier खो दिया। वह बदलाव एक design निर्णय दर्ज करता है: यह data अब आने के बाद बदलता है, जो ठीक वह मामला है जहाँ Fowler एक transform पर एक class की सिफ़ारिश करते हैं। एक manager का सुधार घंटों को update करता है, और हर व्युत्पन्न मान (`overtimeHours`, `grossPayCents`, `taxablePayCents`) इसे तुरंत दर्शाता है, क्योंकि उनमें से कोई भी संग्रहीत नहीं है।

**चरण 3: callers को update करें।** हर module सीमा पर records लपेटता है और object से पूछता है।

```typescript
declare const timeTracking: { fetchShifts(month: string): Promise<ShiftRecord[]> };

const shifts = (await timeTracking.fetchShifts("2026-11")).map((r) => new Shift(r));

// payroll-export.ts
const payrollRows = shifts.map((s) => ({
  employeeId: s.employeeId,
  date: s.date,
  grossPay: (s.grossPayCents / 100).toFixed(2),
}));

// manager-dashboard.ts
const overtimeByEmployee = Map.groupBy(shifts, (s) => s.employeeId);
for (const [employeeId, employeeShifts] of overtimeByEmployee) {
  const total = employeeShifts.reduce((sum, s) => sum + s.overtimeHours, 0);
  if (total > 10) console.warn(`${employeeId} worked ${total} overtime hours this month`);
}

// tax-withholding.ts
const taxableTotal = shifts.reduce((sum, s) => sum + s.taxablePayCents, 0);
```

सीमा और गुणक अब एक बार दिखते हैं। class का मुट्ठी भर records के साथ unit test किया जा सकता है, और एक shift के बारे में नए प्रश्नों, जैसे “क्या इस shift ने विश्राम-अवधि नियम तोड़ा?”, के पास जाने के लिए एक स्पष्ट स्थान है।

## कब उपयोग करें

- **जब तीन या अधिक फ़ंक्शन एक ही रिकॉर्ड को अपने मुख्य आर्गुमेंट के रूप में लेते हैं।** दो एक संयोग हो सकते हैं; तीन एक गुच्छा है।
- **जब वही व्युत्पन्न मान कई स्थानों पर गणना किया जाता है।** गणना को क्लास पर ले जाना [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) और भिन्न सूत्रों के जोखिम को हटाता है।
- **जब स्रोत डेटा बनाए जाने के बाद बदला जाता है।** एक क्लास पर व्युत्पन्न मान हमेशा वर्तमान स्थिति से गणना किए जाते हैं, इसलिए वे पुराने नहीं हो सकते।
- **जब क्लाइंट कोड एक रिकॉर्ड के प्रति [फ़ीचर एनवी](../फ़ीचर-एनवी/) दिखाता है**: यह कुछ गणना करने के लिए बार-बार रिकॉर्ड के फ़ील्ड में पहुँचता है जिसका उत्तर रिकॉर्ड स्वयं दे सकता है।
- **जब आप इनवेरिएंट लागू करने के लिए एक स्थान चाहते हैं।** एक कंस्ट्रक्टर और कुछ संशोधक मेथड अमान्य डेटा को अस्वीकार कर सकते हैं जिसे फ़्री फ़ंक्शनों को हर एक को जाँचना होगा।

## कब उपयोग न करें

- **जब data केवल-पढ़ने योग्य है और सादे data के रूप में उपभोग होता है।** अगर records एक pipeline से templates, JSON responses, या अन्य serializers में बहते हैं, तो [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/) उन्हें सादे objects के रूप में रखता है और हर सीमा पर लपेटने और खोलने से बचाता है।
- **जब functions केवल एक type साझा करते हैं, एक उद्देश्य नहीं।** दस असंबंधित helpers जो संयोग से एक `User` स्वीकार करते हैं एक `User` class पर नहीं हैं। वह रास्ता एक [बड़ी क्लास](../बड़ी-क्लास/) की ओर ले जाता है जो एक साथ billing, notifications, और permissions के बारे में जानती है।
- **जब data लगातार एक serialization सीमा पार करता है।** private fields वाली classes `JSON.stringify` और `structuredClone` में instances के रूप में जीवित नहीं रहतीं। अगर हर function call से पहले एक parse और बाद में एक stringify है, तो functions वाला एक सादा record सरल हो सकता है।
- **जब तर्क वास्तव में किसी अन्य object से संबंधित है।** अगर एक “overtime” गणना shift से अधिक कर्मचारी के अनुबंध पर निर्भर करती है, तो इसे `Shift` पर ले जाना ग़लत घर है। उस data का पालन करें जिसका तर्क सबसे अधिक उपयोग करता है।
- **जब टीम का codebase जानबूझकर functional है।** अपरिवर्तनीय records और free functions पर बने एक codebase में, एक गुच्छे के लिए प्रस्तुत एक अकेली class दोहराव से अधिक आश्चर्यजनक हो सकती है। type के बगल में functions export करने वाला एक module, या एक transform, बेहतर फ़िट हो सकता है।

## संबंधित पैटर्न

- [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/): उसी smell का विकल्प; यह data को लपेटने के बजाय data की एक प्रति में व्युत्पन्न मान जोड़ता है। केवल-पढ़ने वाले data के लिए इसे पसंद करें।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): प्रक्रिया का पहला कदम, कच्चे record को एक object में बदलना जो पहुँच को नियंत्रित करता है।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): class में शामिल होने वाले हर function के लिए दोहराया गया कदम।
- [क्लास निकालें](../क्लास-निकालें/): यात्रा की उलटी दिशा; यह एक मौजूदा class से ज़िम्मेदारियाँ अलग करता है जो बहुत बड़ी हो गई है।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): तैयारी का कदम जब functions एक record के बजाय ढीले मान साझा करते हैं।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): उस कोड की smell जो अपने से अधिक किसी अन्य object के data का उपयोग करता है, जिसका यह refactoring इलाज करती है।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): सारे तर्क के कहीं और होने वाली data classes का anti-pattern; functions को classes में मिलाना एक रास्ता है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जो अक्सर पहली बार में लापता class को प्रकट करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Combine Functions into Class प्रस्तुत करता है और इसकी तुलना Combine Functions into Transform से करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Combine Functions into Class”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, “Combine Functions into Transform”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। व्यवहार के बिना data सर्विसेज़ में तर्क क्यों बिखेरता है। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, “TellDontAsk”, martinfowler.com। व्यवहार को उस data के बगल में ले जाने के पीछे का सिद्धांत जिसका यह उपयोग करता है। <https://martinfowler.com/bliki/TellDontAsk.html>
- Rebecca Wirfs-Brock और Alan McKean, *Object Design: Roles, Responsibilities, and Collaborations*, Addison-Wesley, 2002। प्रासंगिक जानकारी रखने वाले objects को ज़िम्मेदारियाँ कैसे सौंपें।
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। Information Expert सिद्धांत: एक ज़िम्मेदारी उस class को दें जिसके पास इसे पूरा करने के लिए आवश्यक जानकारी है।
- TypeScript Handbook, “Classes”, private fields और accessors सहित। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
