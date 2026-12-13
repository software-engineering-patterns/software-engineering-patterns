---
title: चार-चरणीय टेस्ट
slug: चार-चरणीय-टेस्ट
category: testing
kind: pattern
summary: हर test को setup, exercise, verify, और teardown के रूप में संरचित करें, ताकि fixture जान-बूझकर बनाया और नष्ट किया जाए और हर test दुनिया को ठीक वैसा ही छोड़े जैसा उसने पाया।
aliases:
  - चार-चरण परीक्षण
  - फ़ोर-फ़ेज़ टेस्ट
  - सेटअप-अभ्यास-सत्यापन-टियरडाउन
  - Four-Phase Test
  - Setup-Exercise-Verify-Teardown
tags:
  - unit-testing
  - xunit
  - test-structure
  - test-fixture
related:
  - अरेंज-एक्ट-असर्ट
  - गिवन-व्हेन-देन
  - फ़्रेश-फ़िक्स्चर
  - शेयर्ड-फ़िक्स्चर
  - हर्मेटिक-टेस्ट
  - फ़्लेकी-टेस्ट
  - टेस्ट-डबल
---
# चार-चरणीय टेस्ट

## सारांश

एक Four-Phase Test चार अलग चरणों में चलता है: **setup** [test fixture](https://en.wikipedia.org/wiki/Test_fixture) (test को जिस सब की ज़रूरत है) बनाता है, **exercise** परीक्षण के तहत सिस्टम से अंतःक्रिया करता है, **verify** परिणाम जाँचता है, और **teardown** दुनिया को वैसा वापस रखता है जैसी थी। Gerard Meszaros ने *xUnit Test Patterns* में इसे xUnit परिवार के हर test के मूल आकार के रूप में नाम दिया। [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) की तुलना में इसका विशिष्ट योगदान यह है कि सफ़ाई एक बाद का विचार होने के बजाय एक प्रथम-श्रेणी चरण है।

## अन्य नाम

सेटअप-अभ्यास-सत्यापन-टियरडाउन (Setup-Exercise-Verify-Teardown)। रोज़मर्रा की बातचीत में लोग अक्सर इसे Arrange-Act-Assert कहते हैं, जो पहले तीन चरणों को कवर करता है।

## उद्देश्य

हर test को एक स्पष्ट जीवनचक्र देकर स्वतंत्र और दोहराने योग्य बनाएँ: ठीक वह fixture बनाएँ जिसकी test को ज़रूरत है, इसे एक बार उपयोग करें, परिणाम जाँचें, और fixture द्वारा प्राप्त हर संसाधन छोड़ें, चाहे test पास हुआ या विफल।

## समस्या

एक order सर्विस में एक रात्रिकालीन job है जो पिछले दिन के ऑर्डरों को finance टीम के लिए एक CSV file में लिखता है। इसके tests वास्तविक files लिखते हैं, क्योंकि दिलचस्प bugs file संभालने में हैं: आंशिक writes, ग़लत नाम, पुरानी अस्थायी files। पहले tests जल्दी लिखे गए। हर एक `./tmp/exports` में लिखता है, file वापस पढ़ता है, और assert करता है।

एक महीने के भीतर suite में समस्याएँ हैं। एक test जो जाँचता है “बिना ऑर्डर वाले दिन के लिए कोई file नहीं लिखी जाती” एक developer की machine पर विफल होता है और दूसरे पर पास होता है, क्योंकि एक पहले के test run की एक file अभी भी directory में बैठी है। `orders-2026-03-01.csv` लिखने वाले दो tests अकेले पास होते हैं और विफल होते हैं जब runner files को समानांतर में execute करता है। आधे रास्ते विफल होने वाला एक test एक `.tmp` file पीछे छोड़ता है, और अगले run का directory सामग्री के बारे में assertion भी विफल होता है, इसलिए एक वास्तविक bug तीन लाल tests के रूप में दिखता है। CI agents धीरे-धीरे कचरे से भर जाते हैं।

tests में setup, एक action, और assertions थे। जो उनमें नहीं था वह चौथा चरण था: सफ़ाई का स्वामी कोई नहीं था, इसलिए हर test अगले में state लीक करता था। ये [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) हैं, और कारण संरचनात्मक है।

## संदर्भ और प्रभावी कारक

- **tests को स्वतंत्र होना चाहिए।** एक test का परिणाम इस पर निर्भर नहीं होना चाहिए कि उससे पहले, या उसके साथ समानांतर में, कौन से tests चले।
- **कुछ fixtures test से अधिक जीते हैं।** files, डेटाबेस पंक्तियाँ, खुले sockets, child processes, timers, और environment variables test फ़ंक्शन लौटने पर garbage collected नहीं होते।
- **विफलताएँ प्रवाह को बाधित करती हैं।** एक विफल assertion throw करता है, इसलिए इसके बाद रखा सफ़ाई कोड कभी नहीं चलता जब तक संरक्षित न हो।
- **setup महँगा है।** प्रति test एक डेटाबेस बनाना या एक server शुरू करना धीमा है, जो लोगों को fixtures साझा करने और सफ़ाई छोड़ने के लिए लुभाता है।
- **पाठक test का मुद्दा चाहते हैं।** एक test के बीच में मिला सफ़ाई कोड परीक्षण के तहत व्यवहार को छिपाता है।
- **शुद्ध in-memory tests को teardown नहीं चाहिए।** जहाँ छोड़ने को कुछ नहीं वहाँ चरण को बाध्य करना शोर जोड़ता है।

## समाधान

हर test को चार चरण दें, इस क्रम में:

1. **Setup।** fixture बनाएँ: system under test (SUT), इसके सहयोगी (वास्तविक objects या एक [टेस्ट डबल](../टेस्ट-डबल/)), इनपुट डेटा, और कोई भी बाहरी संसाधन। प्राप्त होते ही पंजीकृत करें कि हर संसाधन कैसे छोड़ा जाएगा।
2. **Exercise।** परीक्षण के तहत व्यवहार को ट्रिगर करने के लिए SUT से अंतःक्रिया करें, आमतौर पर एक कॉल से।
3. **Verify।** परिणाम जाँचें: लौटाए मान, नई state, संसाधनों पर दुष्प्रभाव, या सहयोगियों को की गई कॉलें।
4. **Teardown।** वह छोड़ें जो setup ने प्राप्त किया: files और directories हटाएँ, लेनदेन rollback करें, connections बंद करें, servers रोकें, globals और clocks पुनर्स्थापित करें। teardown चलता है चाहे verify पास हुआ या विफल।

Meszaros setup और teardown लागू करने के कई तरीक़े सूचीबद्ध करते हैं। setup *in-line* (test body में), *delegated* (test द्वारा बुलाए निर्माण helpers को), या *implicit* (`beforeEach` जैसे एक framework hook में) हो सकता है। teardown *garbage-collected* (करने को कुछ नहीं, in-memory objects के लिए डिफ़ॉल्ट), *in-line* (test में एक `try`/`finally`), *implicit* (एक `afterEach` hook), या *automated* (एक registry जो test के दौरान बने हर संसाधन को छोड़ती है) हो सकता है। पैटर्न यह निर्धारित नहीं करता कि कौन सा; यह निर्धारित करता है कि हर चरण मौजूद हो और स्पष्ट रूप से अलग हो।

प्रतिभागी हैं:

- **Test method**: चार चरणों और उनके क्रम का स्वामी।
- **Fixture**: setup जो सब बनाता है, बाहरी संसाधनों सहित।
- **System under test**: वह object या घटक जिसका व्यवहार जाँचा जाता है।
- **Test runner**: hooks बुलाता है, विफलताएँ पकड़ता है, और गारंटी देता है कि teardown hooks चलें।

## संरचना

```mermaid
sequenceDiagram
    participant Runner as Test runner
    participant Test as Test method
    participant Fixture as Fixture (files, DB, server)
    participant SUT as System under test
    Runner->>Test: run
    Test->>Fixture: setup: create resources, register cleanup
    Test->>SUT: exercise: invoke behavior
    SUT->>Fixture: reads and writes
    Test->>SUT: verify: inspect result and state
    Test->>Fixture: verify: inspect side effects
    Runner->>Fixture: teardown: release resources (always, even on failure)
```

अंतिम तीर का प्रभारी runner है। यही मुख्य संरचनात्मक बिंदु है: teardown को test body के अपनी अंतिम पंक्ति तक पहुँचने पर निर्भर नहीं होना चाहिए, इसलिए यह एक `finally` block या एक hook में होता है जिसे runner जो भी हुआ हो बुलाता है।

## उदाहरण

यहाँ export job है। यह एक अस्थायी file में लिखता है और उसका नाम बदलता है, ताकि पाठक कभी आधी लिखी CSV न देखें।

```typescript
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Order {
  id: string;
  placedAt: Date;
  customerEmail: string;
  totalCents: number;
}

export class DailyOrderExport {
  constructor(private readonly outputDir: string) {}

  async export(day: string, orders: readonly Order[]): Promise<string | undefined> {
    const rows = orders
      .filter((o) => o.placedAt.toISOString().startsWith(day))
      .map((o) => [o.id, o.placedAt.toISOString(), o.customerEmail, (o.totalCents / 100).toFixed(2)].join(","));
    if (rows.length === 0) return undefined;

    await mkdir(this.outputDir, { recursive: true });
    const target = path.join(this.outputDir, `orders-${day}.csv`);
    const temp = `${target}.tmp`;
    await writeFile(temp, ["id,placed_at,email,total", ...rows].join("\n") + "\n", "utf8");
    await rename(temp, target);
    return target;
  }
}
```

tests हर मामले को उसकी अपनी अस्थायी directory देते हैं, और इसके बनने के क्षण पर इसके हटाने को पंजीकृत करते हैं। Node का test runner test समाप्त होने पर `t.after` callbacks बुलाता है, पास या विफल:

```typescript
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DailyOrderExport, type Order } from "./daily-order-export.js";

// Delegated setup with automated teardown: whoever creates the directory schedules its removal.
async function tempExportDir(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const order = (id: string, placedAt: string, totalCents: number): Order => ({
  id,
  placedAt: new Date(placedAt),
  customerEmail: `${id}@example.com`,
  totalCents,
});

test("exports only the requested day's orders", async (t) => {
  // Setup
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);
  const orders = [
    order("ord-1", "2026-03-01T09:15:00Z", 4_999),
    order("ord-2", "2026-03-02T00:05:00Z", 1_250),
    order("ord-3", "2026-03-01T23:59:00Z", 300),
  ];

  // Exercise
  const file = await exporter.export("2026-03-01", orders);

  // Verify
  assert.ok(file);
  const lines = (await readFile(file, "utf8")).trimEnd().split("\n");
  assert.deepEqual(lines, [
    "id,placed_at,email,total",
    "ord-1,2026-03-01T09:15:00.000Z,ord-1@example.com,49.99",
    "ord-3,2026-03-01T23:59:00.000Z,ord-3@example.com,3.00",
  ]);
  assert.deepEqual(await readdir(dir), ["orders-2026-03-01.csv"]); // no stray .tmp file

  // Teardown: handled by t.after, registered during setup
});

test("writes nothing for a day with no orders", async (t) => {
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);

  const file = await exporter.export("2026-03-05", [order("ord-1", "2026-03-01T09:15:00Z", 4_999)]);

  assert.equal(file, undefined);
  assert.deepEqual(await readdir(dir), []);
});
```

दूसरा test वही है जो पहले flaky था। यह अब हर machine पर और किसी भी क्रम में पास होता है, क्योंकि इसकी directory नई और ख़ाली है और बाद में हटा दी जाती है। चरण टिप्पणियाँ केवल पहले test में दिखती हैं; दूसरे में ख़ाली पंक्तियाँ संरचना ले जाती हैं।

जब एक framework hook उपलब्ध नहीं है, या जब एक test एक असामान्य संसाधन का स्वामी है, तो `try`/`finally` के साथ in-line teardown सादा विकल्प है:

```typescript
test("export can be re-run for the same day", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  try {
    const exporter = new DailyOrderExport(dir);
    const orders = [order("ord-1", "2026-03-01T09:15:00Z", 4_999)];
    await exporter.export("2026-03-01", orders);

    const file = await exporter.export("2026-03-01", orders);

    assert.ok(file);
    assert.equal((await readFile(file, "utf8")).split("\n").length, 3); // header, one row, trailing newline
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

इसमें setup में एक चरण है जो SUT को बुलाता है (पहला export)। यह जान-बूझकर है: पहला run संदर्भ का हिस्सा है, दूसरा run परीक्षण के तहत व्यवहार है। ऐसी setup कॉलों को exercise चरण शुरू करने वाली ख़ाली पंक्ति के स्पष्ट रूप से ऊपर रखें।

## कब उपयोग करें

- tests जो process heap के बाहर कुछ भी छूते हैं: files, डेटाबेस, queues, ports, environment variables, global singletons, नक़ली timers।
- वास्तविक infrastructure के विरुद्ध integration tests, जहाँ एक लीक पंक्ति या container बाद के tests को प्रभावित करता है।
- suites जो समानांतर में या यादृच्छिक क्रम में चलते हैं, जहाँ स्वतंत्रता एक सुविधा के बजाय एक आवश्यकता है।
- कोई भी xUnit-शैली suite, यह चर्चा करने की साझा शब्दावली के रूप में कि setup और सफ़ाई कोड कहाँ होता है।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) से लड़ने वाली टीमें जिनका मूल कारण बचा हुआ state है।

## कब उपयोग न करें

- शुद्ध in-memory unit tests। teardown चरण garbage collection है; इसे लिखना कुछ नहीं जोड़ता। [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) ख़ाली चरण के बिना वही पैटर्न है।
- व्यवसाय-सामने परिदृश्य। [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) पाठक की भाषा बोलता है; सफ़ाई चरणों के पीछे hooks में होती है।
- जब वातावरण पूरी तरह फेंकने योग्य है, उदाहरण के लिए प्रति test job एक container जो बाद में नष्ट हो जाता है। प्रति-test teardown फिर भी स्वतंत्रता में मदद कर सकता है, लेकिन प्रति-run सफ़ाई मुफ़्त है।
- जब एक [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/) अपरिहार्य रूप से महँगा है (मान लीजिए, एक seeded संदर्भ डेटाबेस) और केवल-पढ़ने के लिए डिज़ाइन किया गया है। इसे प्रति test गिराना इसके उद्देश्य को विफल करेगा; इसे प्रति suite एक बार गिराएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests किसी भी क्रम में स्वतंत्र और दोहराने योग्य हैं | teardown कोड लिखने, समीक्षा करने, और सही करने के लिए अतिरिक्त कोड है |
| विफलताएँ बाद के tests में state लीक नहीं करतीं | बाहरी संसाधनों का प्रति-test setup और teardown धीमा हो सकता है |
| हर प्रकार का कोड कहाँ जाता है इसके लिए स्पष्ट शब्दावली | hooks में अंतर्निहित setup और teardown पाठक से संदर्भ छिपाते हैं |
| CI machines पर संसाधन लीक ग़ायब हो जाते हैं | teardown जो स्वयं विफल हो मूल test विफलता को छिपा सकता है |
| हर xUnit framework और इसके जीवनचक्र hooks में फिट होता है | in-memory tests पर अत्यधिक लागू, यह औपचारिकता जोड़ता है |

केंद्रीय तनाव अलगाव और गति के बीच है। हर test के लिए बनाया और नष्ट किया एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) सबसे मज़बूत अलगाव देता है, और files या in-memory नक़लों के लिए यह सस्ता है। डेटाबेस और servers के लिए यह suite के run समय पर हावी हो सकता है, जो टीमों को साझा fixtures की ओर धकेलता है, जो tests के बीच युग्मन फिर से लाते हैं। एक अच्छा मध्य मार्ग है महँगे, अपरिवर्तनीय हिस्से (एक डेटाबेस server) को साझा करना और हर test को इसका एक ताज़ा, सस्ता टुकड़ा देना (teardown में rollback किया एक लेनदेन, या एक अद्वितीय schema या key prefix)।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्राप्ति पर सफ़ाई पंजीकृत करें।** teardown निर्धारित करने की सबसे सुरक्षित जगह संसाधन बनने के ठीक बाद की पंक्ति है, जैसा `tempExportDir` करता है। इसे भुलाया नहीं जा सकता, और यह तब भी चलता है जब एक बाद का setup चरण throw करे।
- **उल्टे क्रम में teardown करें।** संसाधन अक्सर एक-दूसरे पर निर्भर होते हैं (एक server एक डेटाबेस उपयोग करता है)। उन्हें अंतिम-आया, पहले-गया क्रम में छोड़ें। कई frameworks आपके लिए `after` callbacks को उल्टे पंजीकरण क्रम में चलाते हैं; अपना जाँचें।
- **teardown को मज़बूत बनाएँ।** `force: true` और समान विकल्प उपयोग करें ताकि एक ऐसे संसाधन की सफ़ाई जो कभी पूरी तरह बना नहीं throw न करे और वास्तविक विफलता को न छिपाए।
- **global state पुनर्स्थापित करें।** environment variables, system clock, module-स्तरीय singletons, और नक़ली timers भी बाहरी संसाधन हैं। उन्हें teardown में पुनर्स्थापित करें, या बेहतर, उन्हें inject करें ताकि पुनर्स्थापित करने को कुछ global न हो।
- **डेटाबेस के लिए लेनदेन को प्राथमिकता दें।** setup में एक लेनदेन शुरू करें और teardown में इसे rollback करें। यह तेज़ है और कुछ पीछे नहीं छोड़ता, इस चेतावनी के साथ कि अपने लेनदेन commit करने वाला कोड इसे विफल करता है।
- **setup को दृश्यमान रखें।** `beforeEach` में अंतर्निहित setup पंक्तियाँ बचाता है और पठनीयता की लागत लेता है। delegated setup (एक नामित helper जिसे test बुलाता है) आमतौर पर बेहतर समझौता है।
- **जहाँ हो सके tests को hermetic बनाएँ।** एक [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/) अपने fixture के बाहर किसी चीज़ पर निर्भर नहीं करता, जो teardown चरण को छोटा और निश्चित बनाता है।

## ज्ञात उपयोग

- जेरार्ड मेसारोस (Gerard Meszaros) ने *xUnit Test Patterns* (2007) में Four-Phase Test को xUnit tests की मानक संरचना के रूप में नाम दिया।
- जेयूनिट के `@BeforeEach` और `@AfterEach`, NUnit के `[SetUp]` और `[TearDown]`, और Python के `unittest` `setUp` और `tearDown` methods setup और teardown चरणों को एक समर्पित जगह देते हैं।
- पाइटेस्ट fixtures `yield` के साथ setup को `yield` से पहले और teardown को इसके बाद रखते हैं, और test विफल होने पर भी teardown चलाते हैं।
- नोड का अंतर्निहित test runner `before`, `beforeEach`, `after`, और `afterEach` hooks और प्रति-test `t.after` देता है; Jest और Vitest वही hook नाम देते हैं।

## संबंधित पैटर्न

- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): तीन-चरण संस्करण; Four-Phase Test स्पष्ट teardown जोड़ता है।
- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): व्यावसायिक पाठकों के लिए व्यक्त वही प्रवाह, hooks में teardown के साथ।
- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): एक setup रणनीति जो हर test के लिए एक नया fixture बनाती है, जो teardown को सरल बनाती है।
- [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/): एक setup रणनीति जो tests के पार एक fixture फिर से उपयोग करती है, जो teardown और अलगाव को कठिन बनाती है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): fixture को आत्मनिर्भर रखता है ताकि setup और teardown पूरी तरह test के नियंत्रण में हों।
- [टेस्ट डबल](../टेस्ट-डबल/): अक्सर setup में उन सहयोगियों को बदलने के लिए बनाया जाता है जिन्हें अन्यथा वास्तविक teardown चाहिए।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): वह anti-pattern जिसका कारण अक्सर अनुपस्थित या अविश्वसनीय teardown होता है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <http://xunitpatterns.com/>
- Gerard Meszaros, “Four Phase Test”, xunitpatterns.com। <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002।
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। <https://www.manning.com/books/unit-testing>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020। testing पर अध्याय देखें।
- Node.js दस्तावेज़ीकरण, “Test runner”। <https://nodejs.org/api/test.html>
- Wikipedia, “Test fixture”। <https://en.wikipedia.org/wiki/Test_fixture>
- Wikipedia, “xUnit”। <https://en.wikipedia.org/wiki/XUnit>
