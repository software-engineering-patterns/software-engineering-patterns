---
title: फ़ील्ड का नाम बदलें
slug: फ़ील्ड-का-नाम-बदलें
category: refactorings
kind: refactoring
summary: एक record, class, या data संरचना में एक field का नाम बदलें ताकि यह कहे कि data का क्या मतलब है, हर पाठक और लेखक को update करते हुए, codebase के बाहर वालों सहित।
aliases:
  - फ़ील्ड का नाम बदलें
  - Rename Field
tags:
  - refactoring
  - naming
  - data
  - api-evolution
related:
  - वेरिएबल-का-नाम-बदलें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - रहस्यमय-नाम
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - टॉलरेंट-रीडर
  - सर्वव्यापी-भाषा
  - वर्ज़न्ड-डेटाबेस-माइग्रेशन
---
# फ़ील्ड का नाम बदलें

## सारांश

Rename Field एक record, class, या अन्य data संरचना पर एक property का नाम बदलता है ताकि नाम कहे कि data का क्या मतलब है। एक अकेले TypeScript codebase के अंदर, एक editor का rename command अधिकांश काम करता है। कठिनाई इस बात के साथ बढ़ती है कि field कितनी दूर यात्रा कर चुका है: JSON payloads, database columns, message schemas, analytics queries, और अन्य टीमों के कोड में। Martin Fowler इसे *Refactoring* के दूसरे संस्करण के “Organizing Data” अध्याय में कवर करते हैं, जहाँ व्यापक रूप से उपयोग किए गए records के लिए प्रक्रिया [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) से होकर जाती है ताकि नाम बदलना चरणों में हो सके।

## प्रेरणा

data संरचनाएँ आकार देती हैं कि लोग एक program के बारे में कैसे सोचते हैं। Fowler यह बात Fred Brooks के इस अवलोकन को उद्धृत करके कहते हैं कि tables (data) एक सिस्टम को इसके flowcharts (कोड) से अधिक प्रकट करती हैं। एक field नाम लिखे जाने से कहीं अधिक बार पढ़ा जाता है, कोड में, logs में, database consoles में, API दस्तावेज़ीकरण में, और बातचीत में। जब नाम ग़लत है, तो उन पाठकों में से हर एक कीमत चुकाता है।

field नाम पूर्वानुमेय तरीकों से ग़लत होते हैं:

- **अर्थ बदल गया।** एक invoice पर `date` नामक एक field जारी करने की तिथि के रूप में शुरू हुआ; एक billing बदलाव के बाद, कोड ने वहाँ देय तिथि संग्रहीत करना शुरू किया। हर कोई जो `invoice.date` पढ़ता है उसे अब इतिहास जानना पड़ता है।
- **नाम हमेशा अस्पष्ट था।** `status`, `type`, `value`, `flag`, और `data` इस बारे में कुछ नहीं कहते कि वे क्या रखते हैं। वे [रहस्यमय नाम](../रहस्यमय-नाम/) के field-स्तरीय उदाहरण हैं।
- **शब्दावली बदल गई।** business अब “customer” कहता है जहाँ कोड `client` कहता है, या “fulfillment center” जहाँ कोड `warehouse` कहता है। Domain-Driven Design developers और domain विशेषज्ञों की साझा शब्दावली को [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) कहता है; इससे असहमत field नाम हर बातचीत में अनुवाद त्रुटियाँ पैदा करते हैं।
- **इकाइयाँ ग़ायब हैं।** `timeout`, `amount`, और `weight` उन bugs को आमंत्रित करते हैं जिन्हें `timeoutMs`, `amountCents`, और `weightKg` रोकते हैं। [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) इसलिए खो गया क्योंकि एक टीम के software ने pound-force seconds में impulse मान उत्पन्न किए जबकि दूसरे का newton-seconds की अपेक्षा करता था; नाम में एक इकाई एक सस्ती रक्षा है।
- **दूसरे युग के संक्षिप्त रूप।** `cust_nm` और `ord_dt` उचित थे जब column नाम कुछ अक्षरों तक सीमित थे। अब वे नहीं हैं।

एक field का नाम बदलना एक design उपकरण भी है। अगर आप एक अच्छा नाम नहीं खोज सकते, तो field दो चीज़ें रख सकता है, या record में एक अवधारणा ग़ायब हो सकती है। नाम बदलने की कोशिश अक्सर वह है जिससे आप यह खोजते हैं।

## प्रक्रिया

सही प्रक्रिया field की पहुँच पर निर्भर करती है। शुरू करने से पहले पता लगाएँ कि आप इन तीन मामलों में से किसमें हैं।

**मामला 1: field का उपयोग केवल उस कोड के अंदर होता है जिसे आप नियंत्रित करते हैं और एक साथ compile करते हैं।** यह एक application में अधिकांश fields हैं।

1. अपने editor के rename symbol command का उपयोग करें (Visual Studio Code में F2, WebStorm में Shift+F6)। TypeScript की language सर्विस property घोषणा और हर typed पहुँच का नाम बदलती है, type के विरुद्ध जाँचे गए object literals और destructuring patterns सहित।
2. string-आधारित पहुँच खोजें जिसे type सिस्टम नहीं देख सकता: `record["oldName"]`, string literals के रूप में लिखे `keyof` unions, JSON files में test fixtures, एक object-relational mapper (ORM) के लिए mapping configuration, और validation schemas।
3. type checker और परीक्षण चलाएँ।

**मामला 2: record व्यापक रूप से उपयोग होता है, या आप छोटे कदमों में नाम बदलना चाहते हैं।** ये Fowler की प्रक्रिया है।

1. अगर record पहले से encapsulated नहीं है, तो [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) लागू करें ताकि सभी पहुँच accessors के ज़रिए जाए।
2. class के अंदर private field का नाम बदलें और accessors को इसका उपयोग करने के लिए update करें। परीक्षण चलाएँ।
3. अगर constructor पुराने नाम को एक parameter के रूप में लेता है, तो इसका नाम बदलने के लिए [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करें।
4. accessors का नाम बदलें। परीक्षण चलाएँ।

encapsulation आपको पहले आंतरिक field और बाद में public नाम बदलने देता है, हर एक एक छोटे, सुरक्षित कदम के रूप में, और आपको एक पुराने accessor को कुछ समय के लिए एक deprecated उपनाम के रूप में रखने देता है।

**मामला 3: field एक सीमा पार करता है।** यह एक public API, एक queue पर एक message, एक database column, एक file format, या एक cache में दिखता है। यहाँ, वह कोड जिसे आप फिर से compile नहीं कर सकते पुराना नाम पढ़ता या लिखता है, संभवतः महीनों तक। [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) का उपयोग करें, जिसे parallel change भी कहा जाता है:

1. **विस्तार करें।** पुराने के साथ नया नाम जोड़ें। लेखक दोनों लिखते हैं। पाठक नए नाम को पसंद करते हैं और पुराने पर वापस आते हैं।
2. **migrate करें।** हर उपभोक्ता और उत्पादक को नए नाम पर ले जाएँ। एक database के लिए, नए column को backfill करें और दोनों को sync में रखें, आमतौर पर [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/) के ज़रिए।
3. **संकुचित करें।** जब telemetry दिखाए कि कोई पुराना नाम नहीं पढ़ता या लिखता, तो इसे हटाएँ।

[टॉलरेंट रीडर](../टॉलरेंट-रीडर/) के रूप में बने उपभोक्ता, जो उन fields को अनदेखा करते हैं जिन्हें वे नहीं जानते, विस्तार कदम को दर्दरहित बनाते हैं।

## उदाहरण

एक invoicing सर्विस में एक `Invoice` type है जिसके `date` field का मतलब payment देय तिथि है। एक हालिया bug, जारी करने की तिथि पर भेजा गया एक reminder email, किसी के उचित रूप से यह मानने से आया कि `date` का मतलब वह तिथि है जब invoice जारी किया गया था। टीम इसका नाम `dueDate` में बदलने का निर्णय लेती है। type एक public REST endpoint के ज़रिए उजागर है जिसका उपयोग एक mobile app और दो partner integrations करते हैं।

```typescript
// Before
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  date: Date; // due date
  totalCents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.date;
}

export function toApi(invoice: Invoice) {
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    date: invoice.date.toISOString(),
    total_cents: invoice.totalCents,
  };
}
```

**चरण 1: codebase के अंदर नाम बदलें।** `Invoice` interface में `date` पर editor के rename command का उपयोग करें। TypeScript language सर्विस `isOverdue`, `toApi`, और हर अन्य typed संदर्भ को update करती है। यह API payload में string key `date` को नहीं छूती, जो वह है जो आप चाहते हैं: wire format एक अलग अनुबंध है। टिप्पणी `// due date` अब अनावश्यक है और चली जाती है।

**चरण 2: API का विस्तार करें।** दोनों नाम भेजें, और payload का वर्णन करने वाले type में पुराने को deprecated चिह्नित करें ताकि आंतरिक clients अपने editors में चेतावनी देखें।

```typescript
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  dueDate: Date;
  totalCents: number;
}

export interface InvoicePayload {
  id: string;
  customer_id: string;
  issued_at: string;
  due_date: string;
  /** @deprecated Use due_date. Will be removed after 2027-06-30. */
  date: string;
  total_cents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.dueDate;
}

export function toApi(invoice: Invoice): InvoicePayload {
  const dueDate = invoice.dueDate.toISOString();
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    due_date: dueDate,
    date: dueDate,
    total_cents: invoice.totalCents,
  };
}

// Incoming updates from partners may still use the old name.
export function readDueDate(body: { due_date?: string; date?: string }): Date {
  const raw = body.due_date ?? body.date;
  if (raw === undefined) throw new Error("due_date is required");
  return new Date(raw);
}

// Usage
const payload = toApi({
  id: "INV-2026-0412",
  customerId: "cus_118",
  issuedAt: new Date("2026-11-01"),
  dueDate: new Date("2026-12-01"),
  totalCents: 48_000,
});
console.log(payload.due_date === payload.date); // true
```

**चरण 3: migrate करें और अवलोकन करें।** API changelog और दस्तावेज़ीकरण में बदलाव की घोषणा करें। उन requests को log या गिनें जिनकी bodies `due_date` के बजाय `date` का उपयोग करती हैं, और partner टीमों से आगे बढ़ने को कहें। mobile app को update करें; क्योंकि पुराने app संस्करण महीनों तक installed रहते हैं, पुराने field को responses में तब तक रहना होगा जब तक उन संस्करणों का उपयोग एक सहमत सीमा से नीचे न गिर जाए।

**चरण 4: संकुचित करें।** एक बार आने वाले `date` के लिए metric शून्य तक पहुँचता है और सबसे पुराना समर्थित app संस्करण `due_date` पढ़ता है, `InvoicePayload` से, `toApi` से, और `readDueDate` से `date` हटाएँ। compiler फिर आपको किसी भी ऐसी चीज़ की ओर इंगित करता है जो अभी भी deprecated property का संदर्भ देती थी।

अगर `date` एक database column भी होता, तो आप वहाँ वही तीन चरण चलाते: एक `due_date` column जोड़ें, दोनों लिखें और backfill करें, reads स्विच करें, फिर एक बाद के migration में पुराना column हटाएँ। application instances चलते समय एक अकेले migration में एक column का नाम बदलना एक rolling deployment के दौरान अभी भी पुराना कोड चला रहे हर instance को तोड़ता है।

चरण 1 में कोड बदलाव में सेकंड लगे। चरण 2 से 4 में सप्ताह लगे, और यह सामान्य है। नाम बदलने की लागत उस दूरी के साथ बढ़ती है जो एक नाम ने यात्रा की है, जो आपके द्वारा प्रकाशित किसी भी चीज़ के लिए field नाम चुनने में कुछ अतिरिक्त मिनट बिताने का एक अच्छा तर्क है।

## कब उपयोग करें

- **जब एक फ़ील्ड का नाम अब उससे मेल नहीं खाता जो यह रखता है।** अर्थ बहाव, जैसे डेट का देय तिथि बनना, सबसे ख़तरनाक मामला है क्योंकि पाठक ग़लत नाम पर भरोसा करते हैं।
- **जब व्यावसायिक शब्दावली बदल गई है।** फ़ील्ड नामों को डोमेन विशेषज्ञों द्वारा उपयोग की जाने वाली भाषा के साथ संरेखित करें, ताकि बातचीत और कोड एक ही बात कहें।
- **जब एक फ़ील्ड में इकाइयाँ या अन्य आवश्यक क्वालिफ़ायर नहीं हैं।** अमाउंट से अमाउंटसेंट्स, टाइमआउट से टाइमआउटएमएस।
- **जब आप एक फ़ील्ड को इसके इतिहास के बिना समझा नहीं सकते।** अगर फ़्लैग2 को समझने के लिए एक कहानी चाहिए, तो नाम विफल हो रहा है।
- **एक फ़ील्ड प्रकाशित करने से पहले।** नाम बदलना लगभग मुफ़्त है जब तक फ़ील्ड केवल एक कोडबेस के अंदर रहता है। नामों को एक एपीआई, एक स्कीमा, या एक फ़ाइल फ़ॉर्मेट तक पहुँचने से पहले ठीक करें।
- **एक बड़े पुनर्गठन के भाग के रूप में।** जब आप एक रिकॉर्ड को विभाजित करते हैं या मूव फ़ील्ड के साथ एक फ़ील्ड ले जाते हैं, तो उन फ़ील्ड्स का नाम बदलें जो अपने नए घर में अब अर्थपूर्ण नहीं हैं।

## कब उपयोग न करें

- **जब field एक public अनुबंध में है और नया नाम केवल थोड़ा बेहतर है।** बाहरी उपभोक्ताओं के पार एक expand-and-contract migration वास्तविक समन्वय लेता है। सैकड़ों integrators द्वारा उपयोग किए जाने वाले एक public API में `qty` का नाम `quantity` में बदलना शायद ही कभी इसके लायक है। इसे अगले major संस्करण में ठीक करें, या अर्थ को स्पष्ट रूप से प्रलेखित करें।
- **जब नाम एक बाहरी मानक या सिस्टम द्वारा अनिवार्य है।** एक protocol, एक नियामक के file format, या एक third-party API द्वारा परिभाषित fields को सीमा पर अपने नाम रखने चाहिए। इसके बजाय उन्हें एक adapter या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) में अच्छे आंतरिक नामों पर map करें।
- **जब आप हर पाठक को नहीं खोज सकते।** अन्य टीमों के स्वामित्व वाली ad hoc analytics queries, data warehouse pipelines, log खोजों, या spreadsheets में उपयोग किए गए fields चुपचाप टूट जाएँगे। पहले उन पाठकों को खोजें और सूचित करें, या field को public मानें।
- **जब एक परंपरा से मेल खाने के लिए नाम बदलना कोई अर्थ नहीं जोड़ता।** केवल अपनी आंतरिक casing के अनुरूप एक payload में `customer_id` को `customerId` में बदलना churn है। सीमा पर अनुवाद करें।
- **जब वास्तविक समस्या यह है कि field दो चीज़ें रखता है।** नाम बदलना केवल यह चुनेगा कि नाम किस आधे के बारे में झूठ बोलता है। पहले field को दो fields में विभाजित करें।
- **जब एक नाम बदलना अन्य branches पर चल रहे काम से टकराएगा।** सैकड़ों files में एक नाम बदलना सभी के लिए merge conflicts बनाता है। समय का समन्वय करें, या encapsulated, चरणबद्ध दृष्टिकोण का उपयोग करें ताकि public नाम एक छोटे commit में बदले।

## संबंधित पैटर्न

- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): local variables के लिए वही विचार, जहाँ scope छोटा है और बदलाव आमतौर पर तुच्छ है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): functions का नाम बदलता है, accessors और constructor parameters सहित जो एक field को उजागर करते हैं।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): एक record को accessors में लपेटता है ताकि एक व्यापक रूप से उपयोग किए गए field का नाम चरणों में बदला जा सके।
- [रहस्यमय नाम](../रहस्यमय-नाम/): वह code smell जिसे अधिकांश Rename Field बदलाव संबोधित करते हैं।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): API, message, या database सीमाओं को पार करने वाले fields का नाम बदलने के लिए migration pattern।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): अज्ञात fields को अनदेखा करने वाले उपभोक्ता नया नाम जोड़ना सुरक्षित बनाते हैं।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): वह साझा शब्दावली जिसका अच्छे field नामों को पालन करना चाहिए।
- [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/): column नाम बदलाव कोड बदलावों के साथ कैसे roll out किए जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 9, “Organizing Data”, Rename Field और इसकी चरणबद्ध प्रक्रिया को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Rename Field”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/renameField.html>
- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। प्रकाशित interfaces बदलने के लिए expand, migrate, contract दृष्टिकोण। <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler और Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006। मौजूदा applications के लिए एक संक्रमण अवधि के साथ Rename Column शामिल है।
- Pramod Sadalage और Martin Fowler, “Evolutionary Database Design”, martinfowler.com। <https://martinfowler.com/articles/evodb.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। ubiquitous language विचार का स्रोत जिसे अच्छे field नाम व्यक्त करते हैं।
- Frederick P. Brooks Jr., *The Mythical Man-Month*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। tables और flowcharts के बारे में टिप्पणी शामिल है जिसे Fowler इस refactoring को प्रेरित करते समय उद्धृत करते हैं।
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, Rename Symbol सहित। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Mars Climate Orbiter”। <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
