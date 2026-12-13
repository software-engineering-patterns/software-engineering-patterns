---
title: हाई कोहेज़न
slug: हाई-कोहेज़न
category: grasp
kind: pattern
summary: ज़िम्मेदारियाँ इस तरह सौंपें कि हर क्लास चीज़ों का एक केंद्रित, निकट से संबंधित समूह करे और समझने योग्य, बनाए रखने योग्य और पुनः उपयोग योग्य रहे।
aliases:
  - हाई कोहेज़न
  - उच्च संसक्ति
  - High Cohesion
tags:
  - grasp
  - cohesion
  - modularity
  - responsibility-assignment
related:
  - लो-कपलिंग
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - प्योर-फ़ैब्रिकेशन
  - एकल-उत्तरदायित्व-सिद्धांत
  - गॉड-ऑब्जेक्ट
  - बड़ी-क्लास
  - डाइवर्जेंट-चेंज
  - क्लास-निकालें
---
# हाई कोहेज़न

## सारांश

हाई कोहेज़न वह GRASP (General Responsibility Assignment Software Patterns) सिद्धांत है जो हर क्लास को केंद्रित रखता है। [संसक्ति](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) मापती है कि एक तत्व की ज़िम्मेदारियाँ कितनी मज़बूती से साथ संबंधित हैं। जब आप एक नई ज़िम्मेदारी सौंपें, तो उस विकल्प को प्राथमिकता दें जो हर क्लास को एक प्रकार का काम अच्छी तरह करते रखे, ताकि क्लासें समझने लायक छोटी रहें, एक कारण से बदलें, और असंबंधित बोझ को साथ घसीटे बिना पुनः उपयोग हों।

## उद्देश्य

हर डिज़ाइन तत्व की ज़िम्मेदारियों को मज़बूती से संबंधित और उसके काम की मात्रा को प्रबंधनीय रखना, ताकि जटिलता नियंत्रण में रहे। [लो कपलिंग](../लो-कपलिंग/) की तरह, Larman इसे एक मूल्यांकनात्मक सिद्धांत के रूप में प्रस्तुत करते हैं: आप इसका उपयोग वैकल्पिक असाइनमेंट को परखने के लिए करते हैं, और यह तय करने के लिए कि कब स्पष्ट चुनाव एक क्लास पर अधिक भार डालेगा।

## समस्या

एक सब्सक्रिप्शन सॉफ़्टवेयर कंपनी अपने ग्राहकों को मासिक बिल करती है। तीन वर्षों में, एक क्लास ग्राहक अकाउंट से जुड़ी हर चीज़ की जगह बन गई:

```typescript
class AccountManager {
  async register(email: string, password: string) { /* hash password, insert row, send welcome email */ }
  async changePlan(accountId: string, planId: string) { /* prorate, update row, call payment provider */ }
  async renderInvoicePdf(invoiceId: string) { /* 200 lines of layout code */ }
  async exportCsvForFinance(month: string) { /* query, format, upload to storage */ }
  async resetPassword(token: string, newPassword: string) { /* verify token, hash, update */ }
  isEligibleForTrial(email: string) { /* domain blocklist, previous trials */ }
  // ...41 more methods
}
```

इसमें 47 मेथड, 19 कंस्ट्रक्टर निर्भरताएँ और 3,400 पंक्तियाँ हैं। बिलिंग टीम, पहचान टीम और वित्त टूलिंग टीम सभी इसे हर स्प्रिंट में संपादित करती हैं, और मर्ज टकराव सामान्य हैं। PDF लेआउट में एक बदलाव के लिए एक ऐसी फ़ाइल की समीक्षा करनी पड़ती है जो पासवर्ड भी हैश करती है। इसके यूनिट टेस्ट को इसके सभी 19 सहयोगी मॉक करने पड़ते हैं, ट्रायल पात्रता टेस्ट करने के लिए भी। कोई एक वाक्य में नहीं कह सकता कि क्लास क्या करती है, जो कम संसक्ति का सबसे विश्वसनीय संकेत है। यह एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) है, और यह एक बार में एक उचित दिखने वाला मेथड जोड़कर बढ़ा।

## संदर्भ और प्रभावी कारक

- **स्पष्ट घर अक्सर पहले से व्यस्त होता है।** [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) डेटा रखने वाली क्लास की ओर इशारा करता है, और केंद्रीय डोमेन क्लासें बहुत डेटा रखती हैं।
- **संबंधित काम साथ होना चाहिए।** बहुत बारीक बाँटना एक अवधारणा को कई क्लासों में बिखेरता है और कपलिंग बढ़ाता है।
- **असंबंधित काम अलग कारणों से बदलता है।** बिलिंग नियम, प्रमाणीकरण और दस्तावेज़ रेंडरिंग अलग समय-सारणी पर विकसित होते हैं, अक्सर अलग टीमों द्वारा संचालित।
- **समझ का एक बजट है।** जिस क्लास को आप पढ़ और दिमाग़ में रख सकें उसे सुरक्षित रूप से बदलना उससे आसान है जिसमें आपको खोजना पड़े।
- **पुनः उपयोग को ध्यान चाहिए।** आप एक कोटिंग टूल में प्रोरेशन लॉजिक का पुनः उपयोग नहीं कर सकते अगर वह पासवर्ड हैशिंग और PDF लेआउट से जुड़ा है।

## समाधान

एक ज़िम्मेदारी सौंपते समय, वह विकल्प चुनें जो संसक्ति ऊँची रखे: हर क्लास में ज़िम्मेदारियों का एक छोटा समूह होना चाहिए जो एक ही चीज़ के बारे में हो और साथ उपयोग हो। जब एक क्लास कई प्रकार के काम करने लगे, तो उसे उन रेखाओं पर बाँटें जहाँ काम अलग होता है।

उपयोगी प्रश्न:

- **क्या आप क्लास का वर्णन “और” के बिना एक वाक्य में कर सकते हैं?** “प्लान बदलावों के लिए प्रोरेशन की गणना करती है” सुसंगत है। “अकाउंट प्रबंधित करती है” एक दर्जन काम छिपाता है।
- **क्या मेथड एक ही फ़ील्ड का उपयोग करते हैं?** अगर आधे मेथड पासवर्ड फ़ील्ड और बाकी आधे इनवॉइस फ़ील्ड का उपयोग करते हैं, तो भीतर दो क्लासें हैं।
- **बदलाव कौन माँगता है?** अगर लोगों के कई समूह अलग कारणों से एक ही क्लास में बदलाव माँगते हैं, तो वह क्लास चिंताओं को मिलाती है। Robert C. Martin का [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) इसे “बदलने का एक कारण” के रूप में कहता है।
- **क्या काम अलग प्रकार का है?** डोमेन नियम, स्थायित्व, प्रस्तुति और इंटीग्रेशन अलग प्रकार के काम हैं और आमतौर पर अलग क्लासों में होते हैं, जिसका अक्सर मतलब एक [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/) लाना है।

पारंपरिक संरचित डिज़ाइन पैमाना (Stevens, Myers और Constantine, बाद में Yourdon और Constantine) संसक्ति को सबसे खराब से सबसे अच्छे तक क्रमबद्ध करता है: संयोगवश (दुर्घटना से समूहित असंबंधित चीज़ें), तार्किक (इसलिए समूहित क्योंकि वे एक ही श्रेणी हैं, जैसे “सभी एक्सपोर्ट”), सामयिक (एक ही समय पर चलने वाली, जैसे स्टार्टअप कार्य), प्रक्रियात्मक, संचारात्मक (एक ही डेटा पर काम करने वाली), क्रमिक (एक का आउटपुट अगले को खिलाता है), और कार्यात्मक (सब कुछ एक सुपरिभाषित कार्य में योगदान देता है)। कार्यात्मक या संचारात्मक संसक्ति का लक्ष्य रखें।

## संरचना

```mermaid
classDiagram
    class AccountRegistration {
        +register(email, password) Promise~Account~
    }
    class TrialEligibility {
        +isEligible(email) Promise~boolean~
    }
    class PlanChange {
        +change(accountId, planId, today) Promise~Proration~
    }
    class ProrationCalculator {
        +prorate(current, next, period, today) Proration
    }
    class InvoicePdfRenderer {
        +render(invoice) Promise~Uint8Array~
    }
    class FinanceExport {
        +exportMonth(month) Promise~string~
    }
    AccountRegistration --> TrialEligibility
    PlanChange --> ProrationCalculator
```

हर क्लास अब एक चिंता और हितधारकों के एक समूह को जवाब देती है। `ProrationCalculator` शुद्ध अंकगणित है और एक कोटिंग टूल द्वारा पुनः उपयोग की जा सकती है। `InvoicePdfRenderer` लेआउट जानती है और पासवर्ड के बारे में कुछ नहीं। कुछ तीर दिखाते हैं कि असली जोड़ों पर बाँटने से नई निर्भरताओं का जाल नहीं बना।

## उदाहरण

प्रोरेशन नियम, जो पहले `changePlan` के भीतर दबा था, एक छोटी, कार्यात्मक रूप से सुसंगत क्लास बन जाता है:

```typescript
interface Plan { id: string; monthlyPriceCents: number }
interface BillingPeriod { start: Date; end: Date }
interface Proration { creditCents: number; chargeCents: number; netCents: number }

const DAY_MS = 86_400_000;

class ProrationCalculator {
  prorate(current: Plan, next: Plan, period: BillingPeriod, today: Date): Proration {
    const totalDays = Math.round((period.end.getTime() - period.start.getTime()) / DAY_MS);
    const remainingDays = Math.max(0, Math.round((period.end.getTime() - today.getTime()) / DAY_MS));
    const fraction = remainingDays / totalDays;
    const creditCents = Math.round(current.monthlyPriceCents * fraction);
    const chargeCents = Math.round(next.monthlyPriceCents * fraction);
    return { creditCents, chargeCents, netCents: chargeCents - creditCents };
  }
}
```

प्लान बदलाव यूज़ केस चरणों का समन्वय करता है लेकिन हर प्रकार का काम डेलिगेट करता है। इसकी सभी निर्भरताएँ प्लान बदलने के बारे में हैं:

```typescript
interface Account { id: string; planId: string; period: BillingPeriod; paymentCustomerId: string }
interface Accounts { get(id: string): Promise<Account>; updatePlan(id: string, planId: string): Promise<void> }
interface Plans { get(id: string): Promise<Plan> }
interface Payments { charge(customerId: string, amountCents: number, description: string): Promise<void> }

class PlanChange {
  constructor(
    private readonly accounts: Accounts,
    private readonly plans: Plans,
    private readonly payments: Payments,
    private readonly proration = new ProrationCalculator(),
  ) {}

  async change(accountId: string, newPlanId: string, today: Date): Promise<Proration> {
    const account = await this.accounts.get(accountId);
    if (account.planId === newPlanId) throw new Error("already on this plan");
    const [current, next] = await Promise.all([this.plans.get(account.planId), this.plans.get(newPlanId)]);

    const result = this.proration.prorate(current, next, account.period, today);
    if (result.netCents > 0) {
      await this.payments.charge(account.paymentCustomerId, result.netCents, `Upgrade to ${next.id}`);
    }
    await this.accounts.updatePlan(accountId, newPlanId);
    return result;
  }
}
```

उपयोग और नियम का एक टेस्ट, बिल्कुल बिना मॉक के क्योंकि कैलकुलेटर की कोई निर्भरता नहीं है:

```typescript
const calc = new ProrationCalculator();
const result = calc.prorate(
  { id: "starter", monthlyPriceCents: 2_000 },
  { id: "team", monthlyPriceCents: 5_000 },
  { start: new Date("2026-06-01"), end: new Date("2026-07-01") },
  new Date("2026-06-16"),
);
// 15 of 30 days remain: credit 1000, charge 2500, net 1500
console.log(result); // { creditCents: 1000, chargeCents: 2500, netCents: 1500 }
```

पुराने `AccountManager` की दूसरी ज़िम्मेदारियाँ उसी तरह चलती हैं: पासवर्ड रीसेट और पंजीकरण एक पहचान मॉड्यूल में, PDF रेंडरिंग एक दस्तावेज़ मॉड्यूल में, और वित्त एक्सपोर्ट एक रिपोर्टिंग जॉब में। हर नई क्लास में उन्नीस के बजाय तीन या चार निर्भरताएँ हैं। बिलिंग टीम अब बिलिंग क्लासें संपादित करती है; पहचान टीम पहचान क्लासें संपादित करती है; उनके बदलाव अब टकराते नहीं।

## कब उपयोग करें

- हमेशा, एक जाँच के रूप में जब तय करना हो कि एक नई ज़िम्मेदारी कहाँ जाए। पूछें कि क्या वह उम्मीदवार क्लास के पहले से किए जाने वाले काम में फ़िट होती है।
- एक क्लास बड़ी हो गई है और बढ़ती रहती है: [बड़ी क्लास](../बड़ी-क्लास/) गंध।
- अलग प्रकार के बदलाव एक ही क्लास में आते रहते हैं: [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) गंध।
- एक क्लास को कई असंबंधित निर्भरताएँ चाहिए, या उसके टेस्ट को किसी एक मेथड को चलाने के लिए कई मॉक चाहिए।
- कई टीमें असंबंधित कारणों से एक ही फ़ाइल संपादित करती हैं और मर्ज में टकराती हैं।
- आप लॉजिक के एक टुकड़े (एक गणना, एक सत्यापन) का पुनः उपयोग करना चाहते हैं जो वर्तमान में इन्फ्रास्ट्रक्चर से उलझा है।

## कब उपयोग न करें

- बाँटना उन चीज़ों को अलग करेगा जो हमेशा साथ बदलती हैं, हर बदलाव को कई छोटी क्लासों को छूने पर मजबूर करते हुए: वह कम संसक्ति को [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) से बदलता है।
- क्लास पहले से छोटी और पठनीय है; दो-पंक्ति के एक मेथड को उसकी अपनी क्लास में निकालना बिना लाभ के नेविगेशन लागत जोड़ता है।
- आप एक अकेली अवधारणा के भीतर तकनीकी परत के अनुसार बाँट रहे हैं (एक “गेटर क्लास” और एक “सेटर क्लास”), जो संसक्ति बढ़ाने के बजाय घटाता है।
- कोड एक सरल यूज़ केस के लिए एक सुसंगत [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) है; एक काम करने वाली एक प्रक्रिया सुसंगत है भले ही वह कई टेबल छुए।
- प्रदर्शन-महत्वपूर्ण कोड जहाँ डेटा स्थानीयता अवधारणात्मक अलगाव से अधिक मायने रखती है, और प्रोफ़ाइलिंग यह दिखाती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लासें नाम देने, समझने और समीक्षा करने में आसान हैं | नेविगेट करने के लिए अधिक क्लासें और फ़ाइलें |
| एक कारण से होने वाले बदलाव एक जगह छूते हैं | बहुत दूर तक बाँटना एक अवधारणा को बिखेरता है और कपलिंग बढ़ाता है |
| केंद्रित क्लासें टेस्ट और पुनः उपयोग करने में आसान हैं | सही जोड़ खोजने के लिए डोमेन समझ और पुनरावृत्ति चाहिए |
| टीमें साझा कोड में कम टकराती हैं | एक यूज़ केस को केंद्रित क्लासों को जोड़ने के लिए एक समन्वयक चाहिए हो सकता है |
| Low Coupling को सपोर्ट करता है: केंद्रित क्लासों को कम सहयोगी चाहिए | अत्यधिक विखंडन “रैवियोली कोड” बनाता है जिसे शुरू से अंत तक फ़ॉलो करना कठिन है |

केंद्रीय तनाव Low Coupling और Information Expert के साथ है। Expert व्यवहार को डेटा वाली क्लास की ओर धकेलता है; संसक्ति तब पीछे धकेलती है जब वह व्यवहार एक अलग प्रकार का काम हो। एक क्लास बाँटना संसक्ति बढ़ाता है लेकिन कपलिंग बढ़ा सकता है अगर विभाजन अवधारणाओं के बीच के बजाय एक अवधारणा से होकर गुज़रे। लक्ष्य ऐसे मॉड्यूल हैं जो भीतर मज़बूत और बीच में ढीले हों: उन रेखाओं पर बाँटें जहाँ बदलने के कारण अलग हैं, और जो साथ बदलता है उसे साथ रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नामों को एक टेस्ट के रूप में उपयोग करें।** अगर सबसे अच्छा नाम जो आप पा सकें वह `Manager`, `Helper`, `Utils` या `Processor` है, तो क्लास में शायद एक अकेले उद्देश्य की कमी है।
- **फ़ील्ड उपयोग देखें।** फ़ील्ड के असंयुक्त समूहों को छूने वाले मेथड एक होने की प्रतीक्षा करता विभाजन हैं। Chidamber और Kemerer की LCOM (Lack of Cohesion in Methods) मेट्रिक इस जाँच को स्वचालित करती है, हालाँकि यह एक मोटा संकेत है, लक्ष्य नहीं।
- **रीफ़ैक्टरिंग से बाँटें।** [क्लास निकालें](../क्लास-निकालें/) और [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) यांत्रिक चरण हैं; उन्हें टेस्ट के तहत, एक बार में एक ज़िम्मेदारी करें।
- **संसक्ति हर पैमाने पर लागू होती है।** फ़ंक्शन, क्लासें, मॉड्यूल, पैकेज और सर्विस सभी इससे लाभान्वित होते हैं। [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/) पैकेज-स्तरीय संस्करण है: साथ बदलने वाली क्लासों को समूहित करें।
- **पहले काम के प्रकार अलग करें।** अधिकांश कोडबेस में सबसे तेज़ संसक्ति लाभ स्थायित्व, फ़ॉर्मेटिंग और इंटीग्रेशन कोड को डोमेन क्लासों से बाहर निकालना है।
- **समन्वयकों के लिए मध्यम संसक्ति स्वीकार करें।** एक कंट्रोलर या एप्लिकेशन सर्विस एक यूज़ केस के कई चरणों का समन्वय करती है; वह यूज़ केस के आसपास सुसंगत है भले ही वह कई सहयोगियों को छुए।

## ज्ञात उपयोग

- परतदार आर्किटेक्चर प्रस्तुति, एप्लिकेशन, डोमेन और डेटा एक्सेस को अलग करते हैं ताकि हर परत की सुसंगत ज़िम्मेदारियाँ हों।
- Unix टूल सेट (`grep`, `sort`, `uniq`, `cut`) छोटे प्रोग्राम का एक सुपरिचित उदाहरण है जो हर एक एक काम करता है।
- डोमेन-ड्रिवन डिज़ाइन के बाउंडेड कॉन्टेक्स्ट पूरे मॉडल और टीमों के स्तर पर संसक्ति लागू करते हैं।

## संबंधित पैटर्न

- [लो कपलिंग](../लो-कपलिंग/): साथी सिद्धांत; दोनों मिलकर अच्छी मॉड्यूलर संरचना का वर्णन करते हैं।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): वह सिद्धांत जिसे High Cohesion सबसे अधिक जाँचता और जिस पर भारी पड़ता है।
- [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/): सामान्य उपाय जब Expert संसक्ति घटाएगा, एक केंद्रित क्लास ईजाद करके।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): बदलने के कारणों के संदर्भ में संसक्ति का Robert C. Martin द्वारा पुनर्कथन।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): बहुत कम संसक्ति वाली क्लास का एंटी-पैटर्न।
- [बड़ी क्लास](../बड़ी-क्लास/): वह कोड गंध जो सबसे अधिक कम संसक्ति का संकेत देती है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): एक क्लास के कई अलग कारणों से बदलने की गंध।
- [क्लास निकालें](../क्लास-निकालें/): वह रीफ़ैक्टरिंग जो एक क्लास को बाँटकर संसक्ति बढ़ाती है।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। एक GRASP मूल्यांकनात्मक सिद्धांत के रूप में High Cohesion।
- W. P. Stevens, G. J. Myers और L. L. Constantine, “Structured Design”, *IBM Systems Journal*, खंड 13, अंक 2, 1974। कपलिंग के साथ संसक्ति प्रस्तुत करता है।
- Edward Yourdon और Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979। संसक्ति के स्तर विस्तार से।
- Shyam R. Chidamber और Chris F. Kemerer, “A Metrics Suite for Object Oriented Design”, *IEEE Transactions on Software Engineering*, खंड 20, अंक 6, 1994। LCOM परिभाषित करता है।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। Single-Responsibility Principle और पैकेज संसक्ति सिद्धांत।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Large Class, Divergent Change और Extract Class। <https://martinfowler.com/books/refactoring.html>
- Wikipedia, “Cohesion (computer science)”। <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
