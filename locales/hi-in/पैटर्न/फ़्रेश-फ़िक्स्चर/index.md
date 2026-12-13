---
title: फ़्रेश फ़िक्स्चर
slug: फ़्रेश-फ़िक्स्चर
category: testing
kind: pattern
summary: हर test को उसका अपना नया बना fixture दें, एक बार उपयोग किया और फेंका गया, ताकि कोई test वह state न देख सके या बिगाड़ सके जो दूसरा test पीछे छोड़ गया।
aliases:
  - फ़्रेश फ़िक्स्चर
  - ताज़ा फ़िक्स्चर
  - ताज़ा संदर्भ
  - निजी फ़िक्स्चर
  - Fresh Fixture
  - Fresh Context
  - Private Fixture
tags:
  - test-fixtures
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - शेयर्ड-फ़िक्स्चर
  - चार-चरणीय-टेस्ट
  - अरेंज-एक्ट-असर्ट
  - ऑब्जेक्ट-मदर
  - टेस्ट-डेटा-बिल्डर
  - फ़ेक-ऑब्जेक्ट
  - हर्मेटिक-टेस्ट
  - फ़्लेकी-टेस्ट
---
# फ़्रेश फ़िक्स्चर

## सारांश

एक fresh fixture के साथ, हर test शुरू से वे objects, डेटा, और वातावरण बनाता है जिनकी उसे ज़रूरत है, चलता है, और उन्हें त्याग देता है। एक test से अगले तक कुछ नहीं बचता, इसलिए tests किसी भी क्रम में, अकेले या समानांतर में चल सकते हैं, और फिर भी वैसा ही व्यवहार करते हैं। यह अच्छे कारण से डिफ़ॉल्ट fixture रणनीति है: यह थोड़े setup समय के बदले बड़ी मात्रा में पूर्वानुमेयता देती है।

## अन्य नाम

ताज़ा संदर्भ (Fresh Context), निजी फ़िक्स्चर (Private Fixture)। Gerard Meszaros ये नाम *xUnit Test Patterns* में उपयोग करते हैं, जहाँ Fresh Fixture दो मूल fixture रणनीतियों में से एक है; दूसरी [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/) है।

## उद्देश्य

हर test को हर दूसरे test से, और स्वयं के पहले के runs से, स्वतंत्र बनाएँ, इसके विशेष उपयोग के लिए एक बिल्कुल नया [test fixture](https://en.wikipedia.org/wiki/Test_fixture) बनाकर।

## समस्या

एक टीम clinics की एक श्रृंखला के लिए एक appointment booking सर्विस परखती है। प्रयास बचाने के लिए, पहले tests file के शीर्ष पर बना एक calendar object साझा करते हैं। test “9:00 slot book करता है” पहले चलता है और पास होता है। test “सोमवार के लिए मुक्त slots सूचीबद्ध करता है” आठ slots की अपेक्षा करता है और पास भी होता है, लेकिन केवल इसलिए कि यह संयोग से दूसरा चलता है और लेखक ने इसे लिखते समय 9:00 booking गिनी थी। महीनों बाद कोई एक test जोड़ता है जो एक booking रद्द करता है, runner का क्रम बदलता है, और “मुक्त slots सूचीबद्ध करता है” निरंतर integration में मंगलवार को विफल होने लगता है लेकिन कभी किसी के laptop पर नहीं।

Meszaros विफलताओं के इस परिवार को Erratic Test गंध के तहत सूचीबद्ध करते हैं। परस्पर क्रिया करने वाले tests विफल होते हैं जब दूसरा test साझा state बदलता है। एक अकेला test पूरे suite में पास होता है लेकिन अकेले चलने पर विफल होता है, क्योंकि यह गुप्त रूप से उस setup पर निर्भर था जो दूसरे test ने किया। एक अदोहराने योग्य test पहले run पर पास होता है और दूसरे पर विफल होता है, क्योंकि पहला run एक डेटाबेस में डेटा छोड़ गया। हर एक घंटे बर्बाद करता है, और हर एक suite में भरोसा घटाता है जब तक लोग विफलताओं को पढ़ने के बजाय फिर से चलाना शुरू नहीं कर देते, जो एक [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) संस्कृति की शुरुआत है।

हर मामले में मूल कारण वही है: state जो एक अकेले test से अधिक जीती है।

## संदर्भ और प्रभावी कारक

- **अलगाव विफलताओं को अर्थपूर्ण बनाता है।** अगर एक test केवल अपने कोड और SUT के कारण विफल हो सकता है, तो एक लाल test का हमेशा कुछ मतलब है।
- **setup में समय लगता है।** प्रति test एक fixture बनाना काम दोहराता है, और डेटाबेस या बाहरी सिस्टमों के लिए वह धीमा हो सकता है।
- **tests अकेले पठनीय होने चाहिए।** एक पाठक को दूसरे tests में scroll किए या पहले क्या चला याद रखे बिना एक test की आरंभिक state समझनी चाहिए।
- **समानांतरता को स्वतंत्रता चाहिए।** आधुनिक runners tests को समवर्ती रूप से execute करते हैं; साझा परिवर्तनशील state इसे असुरक्षित बनाती है।
- **कुछ fixtures अपने आप बने रहते हैं।** एक डेटाबेस, file system, या queue में लिखा कुछ भी test से बचता है जब तक कोई इसे न हटाए।
- **दोहराव घुस आता है।** प्रति test सब कुछ बनाना copy-paste setup की ओर ले जा सकता है, जो स्वयं एक अनुरक्षण लागत है।

## समाधान

हर test को इस तरह डिज़ाइन करें कि जो fixture यह उपयोग करता है वह उस test के run के दौरान बने और कभी फिर से उपयोग न हो, बाद के tests द्वारा या बाद के runs द्वारा। इसे [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) के setup चरण में बनाएँ, exercise और verify चरणों में उपयोग करें, और teardown को इसे हटाने दें।

Meszaros इस आधार पर दो रूपांतरों को अलग करते हैं कि fixture कैसे समाप्त होता है:

- **क्षणिक fresh fixture।** fixture केवल memory में रहता है: सादे objects, [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/), in-memory stores। जब test समाप्त होता है, references गिरा दिए जाते हैं और garbage collection ही teardown है। यह सस्ता, आम मामला है।
- **स्थायी fresh fixture।** fixture में कुछ ऐसा शामिल है जो process के references से अधिक जीता है, आमतौर पर एक डेटाबेस में पंक्तियाँ या disk पर files। test को अभी भी इसे एक बार उपयोग करना है, लेकिन इसे स्पष्ट रूप से गिराना होगा (पंक्तियाँ हटाना, एक लेनदेन rollback करना, एक schema गिराना) या अद्वितीय बनाना होगा ताकि बाद के runs इससे टकरा न सकें।

setup स्वयं तीन शैलियों में किया जा सकता है:

- **In-line setup**: test सब कुछ अपनी body में बनाता है। सबसे स्पष्ट, सबसे दोहराव वाला।
- **Delegated setup**: test इरादा-प्रकट करने वाले नामों के साथ helper फ़ंक्शन बुलाता है, जैसे एक [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/) या एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/)।
- **Implicit setup**: एक `beforeEach` hook एक समूह के हर test के लिए fixture बनाता है। कम दोहराव, लेकिन आरंभिक state नज़र से बाहर है।

## संरचना

```mermaid
sequenceDiagram
    participant R as Test runner
    participant H as beforeEach / afterEach
    participant T1 as Test A
    participant T2 as Test B
    R->>H: setup
    H-->>T1: new fixture #1
    R->>T1: run
    R->>H: teardown fixture #1
    R->>H: setup
    H-->>T2: new fixture #2
    R->>T2: run
    R->>H: teardown fixture #2
```

हर test को अपना fixture instance मिलता है। fixture संख्या 1 test B शुरू होने से पहले जा चुका है, इसलिए test A ने जो कुछ किया वह test B को प्रभावित नहीं कर सकता। एक स्थायी fixture के साथ, teardown चरण वास्तविक काम करता है; एक क्षणिक के साथ, यह ख़ाली हो सकता है।

## उदाहरण

परीक्षण के तहत सर्विस appointments को slots में book करती है और दोहरी booking से इनकार करती है। इसका repository एक interface है ताकि unit tests एक in-memory fake और integration tests PostgreSQL उपयोग कर सकें।

```typescript
export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  startsAt: Date;
}

export interface AppointmentStore {
  insert(appointment: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

export class SlotTakenError extends Error {}

export class BookingService {
  constructor(private readonly store: AppointmentStore, private readonly newId: () => string) {}

  async book(clinicId: string, patientId: string, startsAt: Date): Promise<Appointment> {
    if (await this.store.findByClinicAndStart(clinicId, startsAt)) {
      throw new SlotTakenError(`${clinicId} is already booked at ${startsAt.toISOString()}`);
    }
    const appointment = { id: this.newId(), clinicId, patientId, startsAt };
    await this.store.insert(appointment);
    return appointment;
  }
}

export class InMemoryAppointmentStore implements AppointmentStore {
  private readonly rows: Appointment[] = [];
  async insert(a: Appointment) { this.rows.push({ ...a }); }
  async findByClinicAndStart(clinicId: string, startsAt: Date) {
    return this.rows.find((r) => r.clinicId === clinicId && r.startsAt.getTime() === startsAt.getTime());
  }
  async listForDay(clinicId: string, day: string) {
    return this.rows.filter((r) => r.clinicId === clinicId && r.startsAt.toISOString().startsWith(day));
  }
}
```

एक क्षणिक fresh fixture। `beforeEach` हर test के लिए एक नया store, एक नया ID अनुक्रम, और एक नई सर्विस बनाता है। हर test फिर अपनी body में जो भी अतिरिक्त state चाहिए वह व्यवस्थित करता है।

```typescript
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

describe("BookingService", () => {
  let store: InMemoryAppointmentStore;
  let service: BookingService;

  beforeEach(() => {
    store = new InMemoryAppointmentStore();
    let next = 0;
    service = new BookingService(store, () => `apt_${++next}`);
  });

  const monday9am = new Date("2026-06-01T09:00:00Z");

  test("books a free slot", async () => {
    const appointment = await service.book("clinic_north", "pat_1", monday9am);

    assert.equal(appointment.id, "apt_1");
    assert.equal((await store.listForDay("clinic_north", "2026-06-01")).length, 1);
  });

  test("refuses to double-book a slot", async () => {
    await service.book("clinic_north", "pat_1", monday9am);

    await assert.rejects(service.book("clinic_north", "pat_2", monday9am), SlotTakenError);
  });

  test("an empty day has no appointments", async () => {
    // Passes in any order, because this test never sees the bookings above.
    assert.deepEqual(await store.listForDay("clinic_north", "2026-06-01"), []);
  });
});
```

PostgreSQL-समर्थित store के लिए एक स्थायी fresh fixture। हर test को अपना schema मिलता है, test से पहले बनाया और migrate किया और बाद में गिराया गया, ताकि tests एक डेटाबेस server के विरुद्ध समानांतर में चल सकें और एक crashed run कुछ न छोड़े जिस पर बाद का run ठोकर खा सके।

```typescript
import { randomUUID } from "node:crypto";

interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(): Promise<void>;
}

declare function connect(options: { searchPath: string }): Promise<Sql>;
declare function migrate(sql: Sql): Promise<void>;
declare class PostgresAppointmentStore implements AppointmentStore {
  constructor(sql: Sql);
  insert(a: Appointment): Promise<void>;
  findByClinicAndStart(clinicId: string, startsAt: Date): Promise<Appointment | undefined>;
  listForDay(clinicId: string, day: string): Promise<Appointment[]>;
}

async function withFreshSchema<T>(run: (store: AppointmentStore) => Promise<T>): Promise<T> {
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect({ searchPath: "public" });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const sql = await connect({ searchPath: schema });
  try {
    await migrate(sql);
    return await run(new PostgresAppointmentStore(sql));
  } finally {
    await sql.release();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.release();
  }
}

test("postgres store: refuses to double-book a slot", () =>
  withFreshSchema(async (store) => {
    const service = new BookingService(store, randomUUID);
    const slot = new Date("2026-06-01T09:00:00Z");
    await service.book("clinic_north", "pat_1", slot);
    await assert.rejects(service.book("clinic_north", "pat_2", slot), SlotTakenError);
  }));
```

प्रति test एक schema बनाना और migrations चलाना सबसे धीमा विकल्प है। सस्ते विकल्प, गति के लगभग बढ़ते क्रम में, हैं teardown में tables को truncate करना, हर test को एक [database transaction](https://en.wikipedia.org/wiki/Database_transaction) में लपेटना जो rollback हो, और हर test को अद्वितीय keys देना (प्रति test एक ताज़ा clinic ID) ताकि इसकी पंक्तियाँ सफ़ाई के बिना भी किसी और की पंक्तियों से टकरा न सकें।

## कब उपयोग करें

- डिफ़ॉल्ट रूप से, unit tests के लिए। in-memory objects बनाना इतना तेज़ है कि उन्हें साझा करना शायद ही कभी जोखिम के लायक़ है।
- जब भी tests fixture को बदलते हैं: booking, रद्द करना, शेष राशियाँ अद्यतन करना, संदेश उपभोग करना।
- जब tests समानांतर में या यादृच्छिक क्रम में चलते हैं, जो आधुनिक runners तेज़ी से डिफ़ॉल्ट रूप से करते हैं।
- जब आप परस्पर क्रिया करने वाले, अकेले, या अदोहराने योग्य tests से पीड़ित हुए हैं और suite में भरोसा बहाल करना है।
- जब test को अपनी पूर्व-शर्तें दस्तावेज़ित करनी चाहिए ताकि एक पाठक इसे अलगाव में समझ सके।
- एक डेटाबेस के विरुद्ध integration tests के लिए, लेनदेन rollback या अद्वितीय keys के साथ स्थायी रूपांतर उपयोग करते हुए।

## कब उपयोग न करें

- fixture वास्तव में महँगा और केवल-पढ़ने वाला है, उदाहरण के लिए एक बड़ा संदर्भ dataset, एक booted application server, या एक compiled मॉडल। एक [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/), आदर्श रूप से अपरिवर्तनीय, बेहतर सौदा है।
- setup लागत suite पर इतनी बुरी तरह हावी है कि developers tests चलाना बंद कर देते हैं। पहले मापें, फिर केवल महँगा, अपरिवर्तनीय हिस्सा साझा करें।
- test एक जान-बूझकर end-to-end परिदृश्य है जिसके चरण एक-दूसरे पर बनते हैं। इसे कई चरणों वाला एक test बनाएँ बजाय कई tests के जो गुप्त रूप से एक-दूसरे पर निर्भर हैं।
- वातावरण को बिल्कुल सस्ते में फिर से नहीं बनाया जा सकता, जैसे एक third-party sandbox खाता। इसे फिर से बनाने के बजाय इसके भीतर अद्वितीय keys से अलग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests स्वतंत्र हैं: क्रम, समानांतरता, और फिर से चलाना मायने नहीं रखते | setup प्रति test एक बार चलता है, जो भारी fixtures के लिए धीमा है |
| विफलताएँ test और SUT की ओर इशारा करती हैं, कभी एक पड़ोसी की ओर नहीं | स्थायी fixtures को विश्वसनीय teardown या अद्वितीय keys चाहिए |
| हर test अपनी आरंभिक state दस्तावेज़ित करता है | दोहराया setup कोड बढ़ सकता है जब तक helpers में न बाँटा जाए |
| छोटे, न्यूनतम fixtures को प्रोत्साहित करता है | `beforeEach` में अंतर्निहित setup छिपा सकता है कि एक test किस पर निर्भर है |
| किसी भी अकेले test को अकेले चलाना सुरक्षित बनाता है | प्रति-test डेटाबेस या containers CI संसाधनों पर दबाव डाल सकते हैं |

केंद्रीय तनाव अलगाव बनाम गति है। एक fresh fixture यह निश्चितता ख़रीदता है कि एक test का परिणाम केवल test पर निर्भर है, और setup समय से भुगतान करता है। in-memory fixtures के लिए वह लागत नगण्य है और चुनाव आसान है। स्थायी fixtures के लिए, अलगाव छोड़ने से पहले लागत घटाएँ: schemas फिर से बनाने के बजाय लेनदेन rollback करें, सफ़ाई के बजाय अद्वितीय keys उपयोग करें, केवल अपरिवर्तनीय, महँगे हिस्से (एक डेटाबेस server, एक container) साझा करें जबकि उनके अंदर का डेटा ताज़ा रखें। वह संकर आपको एक shared fixture की अधिकांश गति के साथ एक fresh fixture की अधिकांश सुरक्षा देता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **setup में बनाएँ, module load पर नहीं।** एक test file के शीर्ष पर `const store = new Store()` भेष में एक shared fixture है। `let` से घोषित करें और `beforeEach` में असाइन करें।
- **fixtures को न्यूनतम रखें।** केवल वह बनाएँ जिसकी test को ज़रूरत है। Meszaros इसे एक Minimal Fixture कहते हैं; एक सामान्य-उद्देश्य fixture जिसका setup हर test साझा करता है पढ़ने में कठिन और नाज़ुक है।
- **बड़े `beforeEach` blocks पर delegated setup को प्राथमिकता दें।** test के अंदर `const order = anOrder().withItems(2).build()` ताज़ा और पठनीय है।
- **अनियतता को नियंत्रित करें।** एक वास्तविक clock या यादृच्छिक IDs वाला एक fresh fixture फिर भी अदोहराने योग्य हो सकता है। एक निश्चित clock और एक नियतात्मक ID generator inject करें।
- **teardown को मज़बूत बनाएँ।** `finally` या `afterEach` उपयोग करें ताकि एक विफल assertion फिर भी सफ़ाई करे। ऐसे teardown को प्राथमिकता दें जो आंशिक setup सहन करे।
- **छिपे globals पर नज़र रखें।** singletons, module-स्तरीय caches, environment variables, और mocked timers भी साझा state हैं; उन्हें प्रति test reset करें।

## ज्ञात उपयोग

- एक्सयूनिट frameworks डिज़ाइन से हर test method से पहले `setUp` चलाते हैं: JUnit डिफ़ॉल्ट रूप से प्रति test method एक नया test class instance बनाता है, जो fields को हर बार एक ताज़ा मान देता है।
- जेस्ट, वाइटेस्ट, मोका, और नोड का अंतर्निहित test runner प्रति-test setup और teardown के लिए `beforeEach` और `afterEach` hooks देते हैं।
- पाइटेस्ट fixtures डिफ़ॉल्ट रूप से function scope के होते हैं, जो हर test फ़ंक्शन के लिए एक ताज़ा fixture बनाता है।
- जैंगो का `TestCase` हर test को एक लेनदेन में लपेटता है और इसे rollback करता है, डेटाबेस स्तर पर एक स्थायी fresh fixture।
- टेस्टकंटेनर्स suites को फेंकने योग्य डेटाबेस और brokers शुरू करने देता है, अक्सर प्रति test class, प्रति test ताज़ा डेटा के साथ।

## संबंधित पैटर्न

- [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/): विपरीत रणनीति, गति के लिए tests के पार एक fixture फिर से उपयोग करना।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): setup, exercise, verify, teardown; एक fresh fixture पूरी तरह इन चरणों के एक run के अंदर रहता है।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): arrange चरण वह है जहाँ एक fresh fixture बनता है।
- [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/): एक delegated-setup helper जो तैयार fixture objects देता है।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): केवल प्रासंगिक विवरणों को बताते हुए ताज़ा fixture objects बनाता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): धीमे infrastructure को in-memory कार्यान्वयनों से बदलकर fresh fixtures को सस्ता बनाता है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): अलगाव को दूसरे tests से बाहरी दुनिया तक बढ़ाता है।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): वह anti-pattern जिसे बचा हुआ साझा state अक्सर उत्पन्न करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Fresh Fixture”, xunitpatterns.com। <http://xunitpatterns.com/Fresh%20Fixture.html>
- Gerard Meszaros, “Erratic Test”, xunitpatterns.com। <http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler, “Eradicating Non-Determinism in Tests”, martinfowler.com, 2011। <https://martinfowler.com/articles/nonDeterminism.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002। <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- pytest दस्तावेज़ीकरण, “How to use fixtures”। <https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest दस्तावेज़ीकरण, “Setup and Teardown”। <https://jestjs.io/docs/setup-teardown>
- JUnit 5 User Guide। <https://junit.org/junit5/docs/current/user-guide/>
- Wikipedia, “Test fixture”। <https://en.wikipedia.org/wiki/Test_fixture>
